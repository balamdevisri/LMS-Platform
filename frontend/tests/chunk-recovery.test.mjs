import test from 'node:test';
import assert from 'node:assert/strict';

const { isChunkLoadError, claimChunkReload, clearChunkReload } =
  await import('../src/utils/chunkRecovery.ts');
const { recommendCourses } = await import('../src/utils/courseRecommendations.ts');

test('chunk error detection covers browser + MIME + 404 + CSS variants', () => {
  const yes = [
    'Failed to fetch dynamically imported module: https://kaizenq.in/assets/Dashboard-abc.js',
    'Importing a module script failed.',
    'error loading dynamically imported module',
    'Loading chunk 42 failed.',
    'ChunkLoadError: Loading chunk Dashboard failed',
    'Unable to preload CSS for /assets/Dashboard-abc.css',
    'Loading CSS chunk 7 failed',
    'Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of "text/html"',
    'Failed to fetch https://kaizenq.in/assets/AdminDashboard-xyz.js',
  ];
  for (const m of yes) assert.equal(isChunkLoadError(new Error(m)), true, m);
  assert.equal(isChunkLoadError(new Error('Cannot read properties of undefined')), false);
  assert.equal(isChunkLoadError(null), false);
  assert.equal(isChunkLoadError(undefined), false);
});

test('reload guard: once per interval, legacy true flag expired, clear resets', () => {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  const t0 = 1_000_000;
  assert.equal(claimChunkReload('k', t0, storage), true);
  assert.equal(claimChunkReload('k', t0 + 1000, storage), false, 'inside interval: no loop');
  assert.equal(claimChunkReload('k', t0 + 16000, storage), true, 'later deploy can recover again');
  // Legacy permanent flag from before this fix must not block recovery.
  store.set('legacy', 'true');
  assert.equal(claimChunkReload('legacy', t0, storage), true);
  clearChunkReload('k', storage);
  assert.equal(claimChunkReload('k', t0 + 17000, storage), true, 'cleared on success');
});

test('recommendCourses survives non-string tags/skills from real imports', () => {
  const catalog = [
    { id: 'py', slug: 'python', title: 'Python Basics', category: 'Programming', level: 'Beginner', tags: ['python', 42, null, { name: 'oop' }], skills: ['Python', undefined, 7], status: 'Published', visibility: 'public' },
    { id: 'pyfs', slug: 'pyfs', title: 'Python Full Stack', category: 'Tech & Data', level: 'Intermediate', tags: 'not-an-array', skills: [{ x: 1 }, 'Python'], status: 'Published', visibility: 'public' },
    { id: 'genai', slug: 'genai', title: 'Generative AI', category: 'AI & Emerging Tech', level: 'Beginner', tags: [null], skills: 'LLMs', status: 'Published', visibility: 'public' },
  ];
  const guest = recommendCourses(catalog, [], 3);
  assert.ok(guest.length > 0);
  const student = recommendCourses(catalog, [{ ...catalog[0], progress: 100 }], 3);
  assert.ok(student.length > 0);
  assert.match(student[0].reason, /Because you learned Python Basics/);
});
