import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { stripDuplicateLessonTitle } = await import('../src/utils/lessonNormalizer.ts');

test('removes repeated leading title headings (banner + H1 + markdown case)', () => {
  const content = '# What Is Generative AI?\n\n## What Is Generative AI?\n\nGenerative AI creates new content.';
  assert.equal(
    stripDuplicateLessonTitle(content, 'What Is Generative AI?'),
    'Generative AI creates new content.',
  );
});

test('removes numbered / bold / plain leading title copies', () => {
  assert.equal(
    stripDuplicateLessonTitle('## 1.1 What is Python?\n\nPython is a language.', 'What is Python?'),
    'Python is a language.',
  );
  assert.equal(
    stripDuplicateLessonTitle('**React Hooks**\n\nHooks let you use state.', 'React Hooks'),
    'Hooks let you use state.',
  );
});

test('keeps a matching heading later in the lesson and non-duplicate starts', () => {
  const later = 'Intro paragraph.\n\n## What Is Generative AI?\n\nDetails.';
  assert.equal(stripDuplicateLessonTitle(later, 'What Is Generative AI?'), later);
  const other = '## Learning Objectives\n\n- One';
  assert.equal(stripDuplicateLessonTitle(other, 'What Is Generative AI?'), other);
});

test('LessonContentPanel shows the title once for all modules', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const panel = fs.readFileSync(
    path.join(here, '../src/components/learning/LessonContentPanel.tsx'),
    'utf8',
  );
  assert.match(panel, /stripDuplicateLessonTitle\(lessonContent, lessonTitle\)/);
  assert.match(panel, /showBannerTitle\s*\n?\s*\? 'sr-only'/);
  assert.match(panel, /<MarkdownContent content=\{cleanedLessonContent\}/);
});
