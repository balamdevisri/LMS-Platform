import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const { processCanonicalLessonContent, sanitizeLessonContent } = await import('../src/utils/lessonNormalizer.ts');
const dir = new URL('../public/courses-json/', import.meta.url);

const fences = (text) => (text.match(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm) ?? []).map((block) => block.trim());

test('code samples keep event names, script tags and words that contain "on"', () => {
  const code = [
    '```html',
    '<meta name="viewport" content="width=device-width">',
    '<script src="app.js" defer></script>',
    '<button onclick="save()">Save</button>',
    '```',
  ].join('\n');
  const inline = 'Write `<script src="a.js"></script>` and `out.textContent = "Hi"`.';
  const result = processCanonicalLessonContent(`${code}\n\n${inline}`);
  assert.ok(result.includes(code));
  assert.ok(result.includes(inline));
});

test('unsafe HTML outside code is still removed', () => {
  const result = sanitizeLessonContent(
    'Hi <script>steal()</script><img src="x" onerror="steal()"> <a href="javascript:steal()">x</a> <iframe src="x"></iframe>',
  );
  for (const bad of ['<script', 'onerror', 'javascript:', '<iframe', 'steal()']) assert.ok(!result.includes(bad), bad);
});

test('a sentence that starts with "Answer" is not turned into an answer label', () => {
  assert.equal(processCanonicalLessonContent('Answer each question.'), 'Answer each question.');
  assert.match(processCanonicalLessonContent('Answer: 42'), /\*\*Answer:\*\*\s+42/);
});

const upgraded = ['web3-development', 'vlsi-design', 'supply-chain-management', 'ui-ux-design', 'typescript', 'web-development'];

test('every code sample of the six upgraded courses reaches the page unchanged', () => {
  for (const slug of upgraded) {
    const course = JSON.parse(fs.readFileSync(new URL(`${slug}.json`, dir), 'utf8'));
    for (const lesson of course.modules.flatMap((module) => module.lessons)) {
      assert.deepEqual(fences(processCanonicalLessonContent(lesson.content)), fences(lesson.content), lesson.id);
    }
  }
});

test('the six upgraded courses have real lessons and valid quizzes', () => {
  for (const slug of upgraded) {
    const course = JSON.parse(fs.readFileSync(new URL(`${slug}.json`, dir), 'utf8'));
    for (const module of course.modules) {
      const words = module.lessons.reduce((sum, lesson) => sum + lesson.content.split(/\s+/).length, 0);
      assert.ok(words >= 750, `${slug} ${module.title}: ${words} words`);
      const questions = module.lessons.flatMap((lesson) => lesson.quizQuestions ?? []);
      assert.equal(questions.length, 5, `${slug} ${module.title}`);
      for (const q of questions) {
        assert.equal(new Set(q.options).size, 4, q.question);
        assert.ok(q.options[q.correctAnswer], q.question);
        assert.ok(q.explanation, q.question);
        assert.ok(!/no separate understanding|\{course\}/.test(JSON.stringify(q)), q.question);
      }
    }
  }
});
