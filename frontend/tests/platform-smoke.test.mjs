import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(frontendRoot, '..');

test('firestore.rules enforces ownership, handle hijack protection, and default deny', () => {
  const rules = fs.readFileSync(path.join(repoRoot, 'firestore.rules'), 'utf8');

  assert.match(rules, /match \/public_portfolios\/\{handle\}/);
  assert.match(
    rules,
    /allow update:\s*if isAdmin\(\)\s*\|\|\s*\(isSignedIn\(\)\s*&&\s*resource\.data\.studentId == request\.auth\.uid\s*&&\s*request\.resource\.data\.studentId == request\.auth\.uid\)/
  );
  assert.match(
    rules,
    /match \/enrollments\/\{enrollmentId\}[\s\S]*?allow update:\s*if isAdmin\(\)\s*\|\|\s*\(isSignedIn\(\)\s*&&\s*resource\.data\.user_id == request\.auth\.uid\s*&&\s*request\.resource\.data\.user_id == request\.auth\.uid\)/
  );
  assert.match(
    rules,
    /match \/site_analytics_daily\/\{dateKey\}[\s\S]*?hasOnly\(\['date', 'day', 'visitors', 'pageViews', 'pages', 'updatedAt'\]\)/
  );
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('vercel.json includes production HTTP security headers and SPA rewrite', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(repoRoot, 'vercel.json'), 'utf8'));

  assert.ok(Array.isArray(vercel.headers) && vercel.headers.length > 0, 'headers array missing');
  const rootHeaders = vercel.headers.find((h) => h.source === '/(.*)')?.headers || [];
  const headerMap = Object.fromEntries(rootHeaders.map((h) => [h.key, h.value]));

  assert.equal(headerMap['X-Content-Type-Options'], 'nosniff');
  assert.equal(headerMap['X-Frame-Options'], 'DENY');
  assert.equal(headerMap['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.ok(headerMap['Permissions-Policy'], 'Permissions-Policy header missing');

  const spaRewrite = (vercel.rewrites || []).find((r) => r.source === '/(.*)');
  assert.equal(spaRewrite?.destination, '/index.html');
});

test('PortfolioBuilder and PublicPortfolio respect showEmail privacy and omit phone', () => {
  const builderSrc = fs.readFileSync(
    path.join(frontendRoot, 'src/components/portfolio/PortfolioBuilder.tsx'),
    'utf8'
  );
  const publicSrc = fs.readFileSync(
    path.join(frontendRoot, 'src/pages/portfolio/PublicPortfolio.tsx'),
    'utf8'
  );

  assert.doesNotMatch(builderSrc, /phone:\s*userProfile\?\.phone/);
  assert.match(builderSrc, /email:\s*showEmail \? \(email \|\| ''\) : ''/);
  assert.match(publicSrc, /fsData\.showEmail === false \? '' :/);
});

test('ErrorBoundary includes chunk-load recovery and apiClient includes transient retry', () => {
  const ebSrc = fs.readFileSync(
    path.join(frontendRoot, 'src/components/common/ErrorBoundary.tsx'),
    'utf8'
  );
  const apiSrc = fs.readFileSync(
    path.join(frontendRoot, 'src/services/apiClient.ts'),
    'utf8'
  );

  assert.match(ebSrc, /export function isChunkLoadError/);
  assert.match(ebSrc, /kq_chunk_reload_at/);
  assert.match(apiSrc, /export function isRetryableApiError/);
  assert.match(apiSrc, /_transientRetryCount/);
});

test('no unsafe email.includes("admin") substring checks remain in frontend/src', () => {
  const adminAuthSrc = fs.readFileSync(
    path.join(frontendRoot, 'src/utils/adminAuth.ts'),
    'utf8'
  );
  assert.match(adminAuthSrc, /DEFAULT_ADMIN_EMAILS\.includes\(normalized\)/);

  const walk = (dir) => {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };

  for (const file of walk(path.join(frontendRoot, 'src'))) {
    const content = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(
      content,
      /\.includes\(\s*['"]admin['"]\s*\)/,
      `Unsafe .includes('admin') found in ${path.relative(frontendRoot, file)}`
    );
  }
});

test('SettingsPage includes Export My Data privacy download', () => {
  const settingsSrc = fs.readFileSync(
    path.join(frontendRoot, 'src/pages/dashboard/SettingsPage.tsx'),
    'utf8'
  );
  assert.match(settingsSrc, /Export My Data/);
  assert.match(settingsSrc, /kaizenq-my-data-/);
});
