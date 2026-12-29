import test from 'node:test';
import assert from 'node:assert/strict';

const memory = new Map();
globalThis.localStorage ??= {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, String(v)),
  removeItem: (k) => void memory.delete(k),
};
const tutor = await import('../src/services/tutorSuggestions.ts');
const chats = await import('../src/services/tutorChatStore.ts');

test('suggestions change with the page', () => {
  const first = (path) => JSON.stringify(tutor.getPageTutorContext(path).suggestions);
  const pages = ['/', '/courses', '/dashboard', '/quantum-lab'].map(first);
  assert.ok(new Set(pages).size >= 3, 'pages should not all share one list');
  for (const list of pages) assert.ok(JSON.parse(list).length > 0);
});

test('the tutor stays off admin and sign-in pages', () => {
  assert.equal(tutor.isTutorHidden('/admin/courses'), true);
  assert.equal(tutor.isTutorHidden('/login'), true);
  assert.equal(tutor.isTutorHidden('/courses'), false);
});

test('lesson suggestions use headings of the open lesson', () => {
  const content = '# Module 5: Loops\n\n## Learning Objectives\n\n## 5.1 The for loop\ntext\n\n## 5.2 While loops\ntext';
  assert.ok(tutor.lessonTopics(content, 3).some((t) => /for loop/i.test(t)));
  const ctx = tutor.getLessonTutorContext({ lessonTitle: 'Loops', courseTitle: 'Java', content, isCompleted: false });
  assert.match(JSON.stringify(ctx.suggestions), /loop/i);
});

test('saved chats belong to one user', () => {
  const chat = { id: chats.newId(), title: 'Loops', updatedAt: Date.now(), messages: [{ id: '1', role: 'user', text: 'What is a loop?' }] };
  chats.saveChats('user-a', [chat]);
  assert.equal(chats.loadChats('user-a').length, 1);
  assert.equal(chats.loadChats('user-b').length, 0);
});
