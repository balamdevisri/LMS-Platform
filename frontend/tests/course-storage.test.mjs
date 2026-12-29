import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const store = await import('../src/services/courseStorage.ts');
const size = (v) => new TextEncoder().encode(JSON.stringify(v)).length;
const course = (text, extra = {}) => ({ modules: [{ title: 'M', lessons: [{ title: 'L', content: text }] }], ...extra });

test('every bundled course survives packing and fits in Firestore documents', () => {
  const dir = new URL('../public/courses-json/', import.meta.url);
  let split = 0;
  for (const file of readdirSync(dir)) {
    const data = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    if (!Array.isArray(data.modules)) continue;
    const parts = store.splitModules(store.packModules(data.modules));
    if (parts.length > 1) split += 1;
    for (const part of parts) assert.ok(size(part) < 1_000_000, `${file} has a part that is too large`);
    assert.ok(size(store.outlineModules(data.modules)) < 1_000_000, `${file} outline is too large`);
    assert.deepEqual(store.unpackModules(parts.flat()), data.modules, `${file} changed while packing`);
  }
  assert.ok(split >= 2, 'the largest courses need more than one document');
});

test('repeated lesson text is stored once and undefined is dropped', () => {
  const [mod] = store.packModules([{ lessons: [{ content: 'abc', readingContent: 'abc', notes: 'other', video: undefined }] }]);
  assert.deepEqual(mod.lessons[0], { content: 'abc', notes: 'other', same_as_content: ['readingContent'] });
});

test('a module that can never fit is reported, not cut', () => {
  assert.throws(() => store.splitModules([{ title: 'Big', lessons: ['x'.repeat(500)] }], 100), /Big.*too large/);
});

test('a newer content version wins over an older, longer copy', () => {
  const old = course('x'.repeat(5000));
  const fresh = course('better', { contentVersion: 2 });
  assert.ok(store.compareCourseContent(fresh, old) > 0);
  assert.ok(store.compareCourseContent(old, fresh) < 0);
  assert.equal(store.compareCourseContent(course('better', { content_version: 2 }), fresh), 0);
});

test('an empty or incomplete copy never hides real lessons', () => {
  const real = course('lesson');
  assert.ok(store.compareCourseContent({ contentVersion: 9, modules: [] }, real) < 0);
  assert.ok(store.compareCourseContent({ ...real, contentVersion: 9, content_incomplete: true }, real) < 0);
});
