import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { recommendCourses } = await import('../src/utils/courseRecommendations.ts');

const catalog = [
  { id: 'python', slug: 'python', title: 'Python Basics', category: 'Programming', level: 'beginner', tags: ['Python'], skills: ['Python', 'OOP'], status: 'published', visibility: 'public' },
  { id: 'python-adv', slug: 'python-adv', title: 'Advanced Python and OOP', category: 'Programming', level: 'intermediate', tags: ['Python'], skills: ['Python', 'OOP', 'Design Patterns'], status: 'published', visibility: 'public' },
  { id: 'django', slug: 'django', title: 'Django Web Development', category: 'Web Development', level: 'intermediate', tags: ['Python', 'Django'], skills: ['Python', 'Django', 'REST API'], status: 'published', visibility: 'public' },
  { id: 'law', slug: 'law', title: 'Business Law Basics', category: 'Law', level: 'beginner', tags: ['Contract Law'], skills: ['Contract Law'], status: 'published', visibility: 'public' },
  { id: 'quantum', slug: 'quantum', title: 'Quantum Computing', category: 'Quantum', level: 'advanced', tags: ['Qubits'], skills: ['Qubits', 'Quantum Gates'], status: 'published', visibility: 'public' },
  // Duplicate of django (same slug) must never appear twice.
  { id: 'django-copy', slug: 'django', title: 'Django Web Development', category: 'Web Development', level: 'intermediate', tags: ['Python'], skills: ['Python'], status: 'published', visibility: 'public' },
  // Draft must never be recommended.
  { id: 'secret', slug: 'secret', title: 'Secret Python Draft', category: 'Programming', level: 'beginner', tags: ['Python'], skills: ['Python'], status: 'draft', visibility: 'public' },
];

test('recommends similar courses, excludes enrolled and duplicates, gives a reason', () => {
  const enrolled = [{ ...catalog[0], progress: 100 }];
  const result = recommendCourses(catalog, enrolled, 3);
  const titles = result.map((r) => r.course.title);
  assert.ok(!titles.includes('Python Basics'), 'enrolled course excluded');
  assert.equal(new Set(titles).size, titles.length, 'no duplicates');
  assert.ok(!titles.includes('Secret Python Draft'), 'draft excluded');
  assert.ok(
    titles[0] === 'Advanced Python and OOP' || titles[0] === 'Django Web Development',
    `top pick should be Python-related, got ${titles[0]}`,
  );
  assert.ok(titles.indexOf('Business Law Basics') > titles.indexOf('Django Web Development')
    || !titles.includes('Business Law Basics'));
  assert.match(result[0].reason, /Because you learned Python Basics/);
  assert.match(result[0].reason, /Python/);
});

test('guest fallback picks featured/popular beginner courses', () => {
  const guestCatalog = [
    { id: 'a', slug: 'a', title: 'Obscure Advanced Topic', category: 'X', level: 'advanced', tags: [], skills: [], enrollmentCount: 2, status: 'published', visibility: 'public' },
    { id: 'b', slug: 'b', title: 'Popular Beginner Course', category: 'X', level: 'beginner', tags: [], skills: [], featured: true, enrollmentCount: 5000, rating: 4.8, status: 'published', visibility: 'public' },
  ];
  const result = recommendCourses(guestCatalog, [], 2);
  assert.equal(result[0].course.title, 'Popular Beginner Course');
  assert.match(result[0].reason, /Popular starter/);
});

test('empty catalog and limit are safe', () => {
  assert.deepEqual(recommendCourses([], [], 3), []);
  assert.deepEqual(recommendCourses(catalog, [], 0), []);
});

test('dashboard uses pattern-based recommendations with reason line', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dashboard = fs.readFileSync(
    path.join(here, '../src/pages/dashboard/Dashboard.tsx'),
    'utf8',
  );
  assert.match(dashboard, /recommendCourses\(courses, enrolledCourses, 3\)/);
  assert.match(dashboard, /\{reason\}/);
  assert.doesNotMatch(dashboard, /const recommendedCourses = courses\.filter/);
});
