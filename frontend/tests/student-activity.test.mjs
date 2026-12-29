import test from 'node:test';
import assert from 'node:assert/strict';
import { formatStudyTime, mergeCourses, parseActivityDay, summariseActivity } from '../src/services/activitySummary.ts';

const day = (date, study_seconds, events) => parseActivityDay({ user_id: 'u1', date, study_seconds, events });

test('activity over several days is added up without counting a lesson twice', () => {
  const days = [
    day('2026-12-30', 600, {
      a: { type: 'lesson_completed', ref: 'c_1', title: 'Intro', count: 1, last_at: '2026-12-30T10:00:00Z' },
      b: { type: 'code_submit', ref: 'two-sum_python', title: 'Two sum (Python)', count: 2, result: '3/3 tests passed', last_at: '2026-12-30T11:00:00Z' },
      c: { type: 'code_run', ref: 'two-sum_python', title: 'Two sum', count: 5, last_at: '2026-12-30T10:30:00Z' },
    }),
    day('2026-12-29', 90, {
      a: { type: 'lesson_completed', ref: 'c_1', title: 'Intro', count: 1, last_at: '2026-12-29T10:00:00Z' },
      b: { type: 'code_submit', ref: 'two-sum_python', title: 'Two sum (Python)', count: 1, result: '1/3 tests passed', last_at: '2026-12-29T11:00:00Z' },
      d: { type: 'ai_chat', ref: 'Intro', title: 'Intro', count: 4, last_at: '2026-12-29T12:00:00Z' },
    }),
  ];
  const s = summariseActivity(days);
  assert.equal(s.studySeconds, 690);
  assert.equal(s.activeDays, 2);
  assert.equal(s.lessonsCompleted, 1);
  assert.equal(s.codeRuns, 5);
  assert.equal(s.aiChats, 4);
  assert.deepEqual(s.problems, [
    { title: 'Two sum (Python)', tries: 3, result: '3/3 tests passed', lastAt: '2026-12-30T11:00:00Z' },
  ]);
  assert.equal(days[0].entries[0].type, 'code_submit', 'newest action comes first');
});

test('an empty record gives zeros, not invented numbers', () => {
  const s = summariseActivity([parseActivityDay({})]);
  assert.equal(s.studySeconds, 0);
  assert.deepEqual(s.problems, []);
  assert.deepEqual(mergeCourses([], [], (id) => id), []);
});

test('enrolment and progress for the same course become one row', () => {
  const alias = (id) => (id === '1' ? 'linux' : id);
  const rows = mergeCourses(
    [{ course_id: '1', course_title: 'Linux Mastery' }, { course_id: 'python' }],
    [{ course_slug: 'linux', progress: 40, completed_lessons: ['a', 'b'], total_lessons: 5, last_accessed: '2026-12-30T10:00:00Z' }],
    alias
  );
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { key: 'linux', title: 'Linux Mastery', percent: 40, completed: 2, total: 5, lastOpened: '2026-12-30T10:00:00Z' });
  assert.equal(rows[1].title, 'Python');
  assert.equal(rows[1].percent, 0);
});

test('study time reads naturally', () => {
  assert.equal(formatStudyTime(0), '0 min');
  assert.equal(formatStudyTime(20), 'under 1 min');
  assert.equal(formatStudyTime(600), '10 min');
  assert.equal(formatStudyTime(3900), '1 h 5 min');
});
