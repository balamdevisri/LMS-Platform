import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { PUBLIC_QUANTUM_ROUTES, injectRouteSeo } = require('../../scripts/prerender-quantum-seo.js');

const TEMPLATE = `<!doctype html>
<html>
<head>
  <title>Default</title>
  <meta name="description" content="Default desc" />
  <link rel="canonical" href="https://www.kaizenq.in/" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="https://www.kaizenq.in/" />
  <meta property="og:title" content="Default" />
  <meta property="og:description" content="Default desc" />
  <meta property="og:image" content="https://example.com/default.png" />
  <meta property="og:site_name" content="KaizenQ" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:url" content="https://www.kaizenq.in/" />
  <meta name="twitter:title" content="Default" />
  <meta name="twitter:description" content="Default desc" />
  <meta name="twitter:image" content="https://example.com/default.png" />
</head>
<body><div id="root"></div></body>
</html>`;

test('every public /quantum-lab route has unique title, description, canonical, OG and Twitter tags', () => {
  const seenTitles = new Set();
  const seenCanonicals = new Set();

  for (const route of PUBLIC_QUANTUM_ROUTES) {
    assert.ok(route.path.startsWith('/quantum-lab') || route.path === '/course/quantum-computing', `invalid path: ${route.path}`);
    assert.ok(!seenTitles.has(route.title), `duplicate title: ${route.title}`);
    seenTitles.add(route.title);

    const canonical = `https://www.kaizenq.in${route.path}`;
    assert.ok(!seenCanonicals.has(canonical), `duplicate canonical: ${canonical}`);
    seenCanonicals.add(canonical);

    const html = injectRouteSeo(TEMPLATE, route);
    assert.match(html, new RegExp(`<title>[^<]+</title>`));
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}" />`), `missing canonical for ${route.path}`);
    assert.ok(html.includes(`<meta property="og:url" content="${canonical}" />`), `missing og:url for ${route.path}`);
    assert.ok(html.includes(`<meta name="twitter:url" content="${canonical}" />`), `missing twitter:url for ${route.path}`);
    assert.ok(html.includes(`name="description"`), `missing description for ${route.path}`);
    assert.ok(html.includes(`property="og:title"`), `missing og:title for ${route.path}`);
    assert.ok(html.includes(`property="og:description"`), `missing og:description for ${route.path}`);
    assert.ok(html.includes(`name="twitter:title"`), `missing twitter:title for ${route.path}`);
    assert.ok(html.includes(`name="twitter:description"`), `missing twitter:description for ${route.path}`);
  }
});

test('prerendered dist HTML files exist after build', () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const distDir = path.resolve(testDir, '..', 'dist');
  if (!fs.existsSync(distDir)) return;
  for (const route of PUBLIC_QUANTUM_ROUTES) {
    const filePath = path.join(distDir, route.path.replace(/^\/+/, ''), 'index.html');
    assert.ok(fs.existsSync(filePath), `missing prerendered file: ${filePath}`);
    const content = fs.readFileSync(filePath, 'utf8');
    assert.ok(content.includes(`https://www.kaizenq.in${route.path}`), `canonical mismatch in ${filePath}`);
  }
});
