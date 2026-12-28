import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { nextLevel, normalizeDifficulty, pickNext } = await import('../src/services/adaptiveQuiz.ts');

const q = (id, difficulty, correctAnswer = 0) => ({
  id, difficulty, correctAnswer, question: `Question ${id}`, options: ['a', 'b', 'c'],
});

test('normalizeDifficulty defaults unknown/missing values to medium', () => {
  assert.equal(normalizeDifficulty('easy'), 'easy');
  assert.equal(normalizeDifficulty(' Hard '), 'hard');
  assert.equal(normalizeDifficulty('MEDIUM'), 'medium');
  assert.equal(normalizeDifficulty(undefined), 'medium');
  assert.equal(normalizeDifficulty(null), 'medium');
  assert.equal(normalizeDifficulty('expert'), 'medium');
  assert.equal(normalizeDifficulty(3), 'medium');
});

test('two correct in a row step up and reset the streak', () => {
  assert.deepEqual(nextLevel('easy', 0, true), { level: 'easy', streak: 1 });
  assert.deepEqual(nextLevel('easy', 1, true), { level: 'medium', streak: 0 });
  assert.deepEqual(nextLevel('medium', 1, true), { level: 'hard', streak: 0 });
});

test('level clamps at hard and at easy', () => {
  assert.deepEqual(nextLevel('hard', 1, true), { level: 'hard', streak: 0 });
  assert.deepEqual(nextLevel('hard', 0, true), { level: 'hard', streak: 1 });
  assert.deepEqual(nextLevel('easy', 1, false), { level: 'easy', streak: 0 });
});

test('a wrong answer steps down and resets the streak', () => {
  assert.deepEqual(nextLevel('hard', 1, false), { level: 'medium', streak: 0 });
  assert.deepEqual(nextLevel('medium', 1, false), { level: 'easy', streak: 0 });
  // Streak does not carry across a wrong answer.
  let s = nextLevel('easy', 0, true);
  s = nextLevel(s.level, s.streak, false);
  assert.deepEqual(s, { level: 'easy', streak: 0 });
  s = nextLevel(s.level, s.streak, true);
  assert.deepEqual(s, { level: 'easy', streak: 1 });
});

test('pickNext prefers the current level, then the nearest level', () => {
  const questions = [q('h1', 'hard'), q('m1', 'medium'), q('e1', 'easy'), q('e2', 'easy')];
  assert.equal(pickNext(questions, [], 'easy').question.id, 'e1');
  assert.equal(pickNext(questions, [2], 'easy').question.id, 'e2');
  // No easy left: medium is nearest to easy.
  assert.equal(pickNext(questions, [2, 3], 'easy').question.id, 'm1');
  assert.equal(pickNext(questions, [], 'hard').question.id, 'h1');
  // Medium target with only easy/hard left: tie prefers the easier level.
  assert.equal(pickNext([q('h1', 'hard'), q('e1', 'easy')], [], 'medium').question.id, 'e1');
  // Missing difficulty counts as medium.
  assert.equal(pickNext([q('x')], [], 'medium').question.id, 'x');
  // Answered ids are honoured as well as original indexes.
  assert.equal(pickNext(questions, new Set(['e1', 'e2']), 'easy').question.id, 'm1');
});

test('pickNext never repeats and returns null when exhausted', () => {
  const questions = [q('e1', 'easy'), q('m1', 'medium'), q('h1', 'hard')];
  const answered = [];
  const seen = [];
  let picked;
  while ((picked = pickNext(questions, answered, 'medium')) !== null) {
    seen.push(picked.question.id);
    answered.push(picked.index);
  }
  assert.deepEqual([...seen].sort(), ['e1', 'h1', 'm1']);
  assert.equal(new Set(seen).size, questions.length);
  assert.equal(pickNext(questions, [0, 1, 2], 'easy'), null);
  assert.equal(pickNext([], [], 'easy'), null);
});

test('adaptive order asks every question once, so the score is unchanged', () => {
  const questions = [
    q('m1', 'medium', 1), q('e1', 'easy', 0), q('h1', 'hard', 2),
    q('e2', 'easy', 1), q('m2', 'medium', 0), q('h2', 'hard', 1),
  ];
  // Learner answers everything correctly except h1, whatever the order.
  const learnerAnswer = (question) => (question.id === 'h1' ? 0 : question.correctAnswer);
  const runAdaptive = () => {
    let { level, streak } = { level: 'easy', streak: 0 };
    const answers = {};
    const order = [];
    let picked;
    while ((picked = pickNext(questions, Object.keys(answers).map(Number), level)) !== null) {
      order.push(`${picked.question.id}(${picked.question.difficulty})`);
      const answer = learnerAnswer(picked.question);
      answers[picked.index] = answer;
      ({ level, streak } = nextLevel(level, streak, answer === picked.question.correctAnswer));
    }
    return { answers, order };
  };
  const { answers, order } = runAdaptive();
  // Starts easy, steps up after two correct, steps down after the miss.
  assert.deepEqual(order, ['e1(easy)', 'e2(easy)', 'm1(medium)', 'm2(medium)', 'h1(hard)', 'h2(hard)']);
  const adaptiveScore = questions.reduce((s, question, i) => s + (answers[i] === question.correctAnswer ? 1 : 0), 0);
  const straightScore = questions.reduce((s, question) => s + (learnerAnswer(question) === question.correctAnswer ? 1 : 0), 0);
  assert.equal(adaptiveScore, straightScore);
  assert.equal(adaptiveScore, 5);
  assert.equal(Object.keys(answers).length, questions.length);
});

test('all-wrong learner still completes every question at easy', () => {
  const questions = [q('h1', 'hard'), q('m1', 'medium'), q('e1', 'easy')];
  let { level, streak } = { level: 'easy', streak: 0 };
  const answered = [];
  const order = [];
  let picked;
  while ((picked = pickNext(questions, answered, level)) !== null) {
    order.push(picked.question.id);
    answered.push(picked.index);
    ({ level, streak } = nextLevel(level, streak, false));
    assert.equal(level, 'easy');
    assert.equal(streak, 0);
  }
  assert.deepEqual(order, ['e1', 'm1', 'h1']);
});

test('generated questions are tagged by template type and the record payload is unchanged', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const generator = fs.readFileSync(path.join(here, '../src/services/assessmentQuestions.ts'), 'utf8');
  // type 0 definition = easy, type 1/3 term = medium, type 2 pairing = hard,
  // fallback = easy, authored questions pass through (default medium).
  assert.match(generator, /picks\.map\(\(p\) => p\.definition\)[\s\S]*?'easy'\)/);
  assert.match(generator, /picks\.map\(\(p\) => `\$\{concept\.term\} — \$\{p\.definition\}`\)[\s\S]*?'hard'\)/);
  assert.equal((generator.match(/'medium'\)/g) || []).length, 2);
  assert.match(generator, /difficulty: normalizeDifficulty\(q\.difficulty\)/);

  const quiz = fs.readFileSync(path.join(here, '../src/components/learning/AssessmentQuiz.tsx'), 'utf8');
  assert.match(quiz, /Level: \{difficultyLabel\(level\)\} • Streak \{streak\}\/2/);
  // Same recorded-attempt payload fields as before adaptive ordering.
  for (const field of ['uid:', 'email:', 'name:', 'courseSlug:', 'courseTitle,', 'moduleTitle:', 'score: finalScore', 'total: questions.length', 'answered: Object.keys(finalAnswers).length']) {
    assert.ok(quiz.includes(field), `recordQuizAttempt payload keeps ${field}`);
  }
  assert.match(quiz, /score \/ questions\.length >= 0\.6/);
});
