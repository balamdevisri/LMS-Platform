import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/pages/courses/CoursesList.tsx', import.meta.url), 'utf8');
const index = JSON.parse(readFileSync(new URL('../public/courses-json/index.json', import.meta.url), 'utf8'));
const courses = Array.isArray(index) ? index : index.courses;

// Same token rule the page uses: every word must match the haystack.
const search = (query) => {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return courses.filter((c) => {
    const haystack = [c.title, c.shortDescription, c.description, c.category,
      ...(c.skills || []), ...(c.tags || [])].filter(Boolean).join(' ').toLowerCase();
    return terms.every((term) => haystack.includes(term));
  }).map((c) => c.slug);
};

test('course search is token-based, not exact-phrase', () => {
  assert.match(page, /terms\.every\(\(term\) => haystack\.includes\(term\)\)/);
  assert.ok(search('python oops').includes('python-through-oops'), search('python oops').join(','));
  assert.ok(search('react').includes('react-js-complete-course'));
  assert.ok(search('machine learning').length >= 1);
  assert.equal(search('zxqw vbnm').length, 0);
});
