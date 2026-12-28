import test from 'node:test';
import assert from 'node:assert/strict';

const { assessDropoutRisk, parseTimestampMs } = await import('../src/services/dropoutRisk.ts');

const NOW = Date.parse('2026-12-28T12:00:00.000Z');
const daysAgo = (d) => new Date(NOW - d * 24 * 60 * 60 * 1000).toISOString();
const enroll = (over = {}) => ({
  user_id: 'u1', user_email: 'a@example.com', course_slug: 'python',
  course_title: 'Python', status: 'active', progress: 50,
  enrolled_at: daysAgo(40), progress_updated_at: daysAgo(1), ...over,
});
const quiz = (score, total, over = {}) => ({
  user_id: 'u1', courseSlug: 'python', score, total, created_at: daysAgo(2), ...over,
});

test('insufficient when no usable data', () => {
  const r = assessDropoutRisk({ user_id: 'u1', course_slug: 'python' }, [], NOW);
  assert.equal(r.level, 'insufficient');
  assert.equal(r.progress, null, 'missing progress is unknown, not 0');
  assert.equal(r.daysInactive, null);
});

test('completed and cancelled are excluded', () => {
  const done = assessDropoutRisk(enroll({ progress: 100, progress_updated_at: daysAgo(60) }), [], NOW);
  assert.equal(done.level, 'low');
  assert.equal(done.excluded, true);
  assert.match(done.reasons[0], /completed/i);
  const cancelled = assessDropoutRisk(enroll({ status: 'cancelled', progress_updated_at: daysAgo(60) }), [], NOW);
  assert.equal(cancelled.excluded, true);
  assert.match(cancelled.reasons[0], /cancelled/i);
});

test('grace period: enrolled under 3 days is not flagged inactive', () => {
  const r = assessDropoutRisk(enroll({ enrolled_at: daysAgo(2), progress: 0, progress_updated_at: undefined }), [], NOW);
  assert.equal(r.level, 'low');
  assert.match(r.reasons[0], /grace/i);
});

test('inactivity boundaries: 6 low, 7 medium, 13 medium, 14 high', () => {
  const at = (d) => assessDropoutRisk(enroll({ progress_updated_at: daysAgo(d) }), [], NOW).level;
  assert.equal(at(6), 'low');
  assert.equal(at(7), 'medium');
  assert.equal(at(13), 'medium');
  assert.equal(at(14), 'high');
});

test('never started for 7+ days is high', () => {
  const r = assessDropoutRisk(
    enroll({ enrolled_at: daysAgo(7), progress: 0, progress_updated_at: daysAgo(7) }), [], NOW);
  assert.equal(r.level, 'high');
  assert.ok(r.reasons.some((x) => /never started/i.test(x)));
  // A quiz attempt means they did start something.
  const started = assessDropoutRisk(
    enroll({ enrolled_at: daysAgo(7), progress: 0, progress_updated_at: daysAgo(1) }),
    [quiz(8, 10)], NOW);
  assert.ok(!started.reasons.some((x) => /never started/i.test(x)));
});

test('slow pace uses days since enrollment vs progress, labelled honestly', () => {
  const r = assessDropoutRisk(
    enroll({ enrolled_at: daysAgo(30), progress: 20, progress_updated_at: daysAgo(1) }), [], NOW);
  assert.equal(r.level, 'medium');
  assert.ok(r.reasons.some((x) => /slow pace/i.test(x) && /no course deadline/i.test(x)));
  const early = assessDropoutRisk(
    enroll({ enrolled_at: daysAgo(14), progress: 5, progress_updated_at: daysAgo(1) }), [], NOW);
  assert.equal(early.level, 'medium');
});

test('quiz thresholds: <40 + inactive 7+ high, 40-59 medium, <2 attempts ignored', () => {
  const inactive = { progress_updated_at: daysAgo(8) };
  const oldQuiz = (s, t) => quiz(s, t, { created_at: daysAgo(8) });
  const high = assessDropoutRisk(enroll(inactive), [oldQuiz(3, 10), oldQuiz(2, 10)], NOW);
  assert.equal(high.level, 'high');
  assert.equal(high.quizAvg, 25);
  assert.equal(high.quizCount, 2);

  const medium = assessDropoutRisk(enroll(), [quiz(5, 10), quiz(4, 10)], NOW);
  assert.equal(medium.level, 'medium');
  assert.equal(medium.quizAvg, 45);

  const single = assessDropoutRisk(enroll(), [quiz(1, 10)], NOW);
  assert.equal(single.level, 'low', 'one attempt must not affect risk');
  assert.equal(single.quizCount, 1);

  const good = assessDropoutRisk(enroll(), [quiz(9, 10), quiz(8, 10)], NOW);
  assert.equal(good.level, 'low');
});

test('quiz join requires same user and course; total<=0 ignored', () => {
  const r = assessDropoutRisk(enroll(), [
    quiz(1, 10, { user_id: 'other' }),
    quiz(1, 10, { courseSlug: 'java' }),
    quiz(0, 0),
    quiz(9, 10),
  ], NOW);
  assert.equal(r.quizCount, 1);
  assert.equal(r.quizAvg, 90);
});

test('timestamp parsing: ISO, epoch seconds, Firestore-like', () => {
  assert.equal(parseTimestampMs('2026-12-28T12:00:00.000Z'), NOW);
  assert.equal(parseTimestampMs(NOW / 1000), NOW);
  assert.equal(parseTimestampMs({ seconds: NOW / 1000, nanoseconds: 0 }), NOW);
  assert.equal(parseTimestampMs({ _seconds: NOW / 1000 }), NOW);
  assert.equal(parseTimestampMs({ toMillis: () => NOW }), NOW);
  assert.equal(parseTimestampMs('not-a-date'), null);
  assert.equal(parseTimestampMs(undefined), null);

  const r = assessDropoutRisk(
    enroll({ progress_updated_at: { seconds: (NOW - 14 * 86400000) / 1000 } }), [], NOW);
  assert.equal(r.level, 'high');
  assert.equal(r.daysInactive, 14);
});

test('progress field variants are read; unknown progress does not fake pace', () => {
  const r = assessDropoutRisk(
    enroll({ progress: undefined, progress_percentage: 20, enrolled_at: daysAgo(40) }), [], NOW);
  assert.equal(r.progress, 20);
  assert.equal(r.level, 'medium');
  const unknown = assessDropoutRisk(
    enroll({ progress: undefined, enrolled_at: daysAgo(40), progress_updated_at: daysAgo(1) }), [], NOW);
  assert.equal(unknown.progress, null);
  assert.equal(unknown.level, 'low');
});
