import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const { getCourseCover } = await import('../src/components/courses/courseVisuals.ts');
const root = new URL('../public/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('courses-json/index.json', root), 'utf8'));
const courses = Array.isArray(index) ? index : index.courses;

test('every catalogue course has a picture, and local ones exist', () => {
  for (const course of courses) {
    const cover = getCourseCover(course);
    assert.ok(cover, `${course.slug} has no picture`);
    if (cover.startsWith('/')) assert.ok(existsSync(new URL(`.${cover}`, root)), `${cover} is missing`);
  }
});

test('a cover uploaded by an admin wins; a course without one gets the drawn cover', () => {
  const uploaded = 'https://firebasestorage.googleapis.com/v0/b/x/o/cover.webp';
  assert.equal(getCourseCover({ slug: 'python-through-oops', thumbnail: uploaded }), uploaded);
  assert.equal(getCourseCover({ slug: 'new-course' }), null);
});
