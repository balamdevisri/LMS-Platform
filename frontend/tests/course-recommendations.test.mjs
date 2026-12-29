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
  assert.match(dashboard, /recommendCourses<any>\(courses, enrolledCourses, 3\)/);
  assert.match(dashboard, /\{reason\}/);
  assert.doesNotMatch(dashboard, /const recommendedCourses = courses\.filter/);
});

// Correctness audit 28 Dec 2026: sample profiles on real-catalog-shaped data.
// Pure TF-IDF put sideways duplicates first (Python OOPs -> Java OOPs).
const realCatalog = [
  { id: 'py', slug: 'python-through-oops', title: 'Python Through OOPs', category: 'Programming', level: 'Beginner', tags: ['python', 'programming', 'oop'], skills: ['Python', 'OOP', 'Classes', 'Inheritance', 'Polymorphism'], shortDescription: 'Python programming with OOP classes inheritance', status: 'published', visibility: 'public', featured: true, enrollmentCount: 900, rating: 4.8 },
  { id: 'java', slug: 'java-through-oops', title: 'Java Through OOPs', category: 'Programming', level: 'Beginner', tags: ['java', 'programming', 'oop'], skills: ['Java', 'OOP', 'Classes', 'Inheritance', 'Polymorphism', 'Interfaces'], shortDescription: 'Java programming with OOP classes inheritance', status: 'published', visibility: 'public' },
  { id: 'pyfs', slug: 'python-full-stack-development', title: 'Python Full Stack Development', category: 'Tech & Data', level: 'Intermediate', tags: ['Python', 'Django / Flask', 'REST APIs'], skills: ['Python', 'Django / Flask', 'REST APIs', 'PostgreSQL'], shortDescription: 'Build web apps with Python Django REST APIs', status: 'published', visibility: 'public' },
  { id: 'javafs', slug: 'java-full-stack-development', title: 'Java Full Stack Development', category: 'Tech & Data', level: 'Intermediate', tags: ['Java', 'Spring Boot', 'REST APIs'], skills: ['Java', 'Spring Boot', 'REST APIs', 'MySQL / PostgreSQL'], shortDescription: 'Build web apps with Java Spring Boot REST APIs', status: 'published', visibility: 'public' },
  { id: 'sel', slug: 'selenium-testing-java', title: 'Selenium Testing with Java', category: 'Software Tools & Platforms', level: 'Intermediate', tags: ['Selenium WebDriver', 'Java'], skills: ['Selenium WebDriver', 'Java', 'TestNG'], shortDescription: 'Automate testing with Selenium and Java', status: 'published', visibility: 'public' },
  { id: 'genai', slug: 'generative-ai-agentic-ai', title: 'Generative AI — From Fundamentals to Real-World Applications', category: 'AI & Emerging Tech', level: 'Beginner to Advanced', tags: ['LLMs', 'RAG', 'Vector Databases'], skills: ['LLMs & Transformers', 'Prompt Engineering', 'LLM APIs', 'RAG', 'AI Agents & Tool Use', 'AI Evaluation'], shortDescription: 'Generative AI LLMs RAG agents applications', status: 'published', visibility: 'public' },
  { id: 'ml', slug: 'machine-learning', title: 'Machine Learning', category: 'AI & Emerging Tech', level: 'Intermediate', tags: ['Python', 'Scikit-learn'], skills: ['Python', 'Scikit-learn', 'Regression', 'Classification', 'Model Evaluation'], shortDescription: 'Machine learning models regression classification evaluation', status: 'published', visibility: 'public' },
  { id: 'aifund', slug: 'ai-domain-fundamentals', title: 'AI Domain Fundamentals', category: 'AI & Emerging Tech', level: 'Beginner', tags: ['AI'], skills: ['Maths for AI', 'Python', 'Statistics', 'ML Concepts'], shortDescription: 'AI fundamentals maths statistics', status: 'published', visibility: 'public' },
  { id: 'arvr', slug: 'ar-vr-development', title: 'AR/VR Development', category: 'AI & Emerging Tech', level: 'Intermediate', tags: ['Unity', 'VR'], skills: ['Unity', 'C#', 'XR Interaction Toolkit', '3D Design'], shortDescription: 'AR VR Unity 3D interaction', status: 'published', visibility: 'public' },
  { id: 'react', slug: 'react-js-complete-course', title: 'React JS Complete Course', category: 'Frontend Development', level: 'Beginner', tags: ['react', 'javascript'], skills: ['React', 'JavaScript', 'Hooks'], shortDescription: 'React frontend JavaScript', status: 'published', visibility: 'public', featured: true, enrollmentCount: 800, rating: 4.7 },
];

test('audit: Python beginner completed -> Python next step first, not Java sideways', () => {
  const enrolled = [{ ...realCatalog[0], progress: 100 }];
  const titles = recommendCourses(realCatalog, enrolled, 3).map((r) => r.course.title);
  assert.equal(titles[0], 'Python Full Stack Development', `got ${titles.join(', ')}`);
});

test('audit: Java completed -> Java Full Stack first', () => {
  const enrolled = [{ ...realCatalog[1], progress: 100 }];
  const titles = recommendCourses(realCatalog, enrolled, 3).map((r) => r.course.title);
  assert.equal(titles[0], 'Java Full Stack Development', `got ${titles.join(', ')}`);
});

test('audit: GenAI in progress -> Machine Learning first, no beginner/backwards or AR-VR random', () => {
  const enrolled = [{ ...realCatalog[5], progress: 40 }];
  const titles = recommendCourses(realCatalog, enrolled, 3).map((r) => r.course.title);
  assert.equal(titles[0], 'Machine Learning', `got ${titles.join(', ')}`);
  assert.ok(!titles.includes('AI Domain Fundamentals'), `backwards beginner in ${titles.join(', ')}`);
  assert.ok(!titles.includes('AR/VR Development'), `random AR/VR in ${titles.join(', ')}`);
});

test('audit: guest gets beginner starter courses', () => {
  const result = recommendCourses(realCatalog, [], 3);
  assert.ok(result.length > 0);
  assert.ok(result.every((r) => /beginner/i.test(r.course.level || '')),
    `guest top-3 should be beginner, got ${result.map((r) => r.course.title).join(', ')}`);
});

test('real CourseContext shape: capitalised Published status is not filtered out', () => {
  // CourseContext normalizes status to 'Published'/'Draft'. The old
  // exact-lowercase check filtered out every real course, so the
  // "Recommended for you" section never rendered for anyone.
  const ctxCatalog = [
    { id: 'py', slug: 'python-through-oops', title: 'Python Through OOPs', category: 'Programming', level: 'Beginner', tags: ['python'], skills: ['Python', 'OOP'], status: 'Published', visibility: 'public', featured: true, enrollmentCount: 900, rating: 4.8 },
    { id: 'pyfs', slug: 'python-full-stack-development', title: 'Python Full Stack Development', category: 'Tech & Data', level: 'Intermediate', tags: ['Python'], skills: ['Python', 'Django'], status: 'Published', visibility: 'public' },
    { id: 'draft1', slug: 'secret-draft', title: 'Secret Draft Course', category: 'Programming', level: 'Beginner', tags: ['python'], skills: ['Python'], status: 'Draft', visibility: 'public' },
  ];
  const guest = recommendCourses(ctxCatalog, [], 3);
  assert.ok(guest.length > 0, 'guest fallback must return courses for Published catalog');
  assert.ok(!guest.map((r) => r.course.title).includes('Secret Draft Course'), 'Draft excluded');
  const student = recommendCourses(ctxCatalog, [{ ...ctxCatalog[0], progress: 100 }], 3);
  assert.equal(student[0].course.title, 'Python Full Stack Development');
  assert.match(student[0].reason, /Because you learned Python Through OOPs/);
});

test('visibility: both dashboards render Recommended for you high, with placeholder', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const student = fs.readFileSync(path.join(here, '../src/pages/dashboard/Dashboard.tsx'), 'utf8');
  const admin = fs.readFileSync(path.join(here, '../src/pages/admin/AdminDashboard.tsx'), 'utf8');
  // Student: resume hero first, then Recommended before the summary cards.
  // The enrolled list above it stays capped so phones reach it quickly.
  const recommendedAt = student.indexOf('/>Recommended for you');
  assert.ok(recommendedAt > student.indexOf('<DashboardHero'));
  assert.ok(recommendedAt < student.indexOf('{/* Summary Cards */}'));
  assert.match(student, /otherCourses\.slice\(0, 2\)/);
  assert.match(student, /Loading recommendations for you/);
  assert.doesNotMatch(student, /\{recommendedCourses\.length > 0 && \(\s*<div className="space-y-4">\s*<div className="flex items-center justify-between">\s*<h2[^>]*><Sparkles[^>]*\/>Recommended for you/);
  // Admin (where admin-role users land): guest fallback + reason + course links.
  assert.match(admin, /recommendCourses\(courses, \[\], 3\)/);
  assert.match(admin, /Recommended for you/);
  assert.match(admin, /\{reason\}/);
  assert.match(admin, /to=\{`\/course\/\$\{course\.slug \|\| course\.id\}`\}/);
  assert.match(admin, /Loading recommendations for you/);
});
