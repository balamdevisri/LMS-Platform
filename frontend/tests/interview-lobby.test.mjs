import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { joinNotes, questionMix, loudness } = await import('../src/services/interviewLobby.ts');
const { buildInterview } = await import('../src/services/aiInterviewer.ts');
const page = readFileSync(new URL('../src/pages/dashboard/AiInterviewerPage.tsx', import.meta.url), 'utf8');

test('the lobby says what is missing, and nothing when all is ready', () => {
  const ready = { cameraOn: true, micOn: true, voiceOn: true, canTranscribe: true, hasResume: true };
  assert.deepEqual(joinNotes(ready), []);
  assert.match(joinNotes({ ...ready, micOn: false })[0], /mic is off/);
  assert.match(joinNotes({ ...ready, micOn: false, canTranscribe: false })[0], /type your answers/);
  assert.equal(joinNotes({ cameraOn: false, micOn: false, voiceOn: false, canTranscribe: true, hasResume: false }).length, 4);
});

test('the question mix adds up to the interview', () => {
  const questions = buildInterview('python', 'beginner', { skills: ['Python'], projects: ['Shop'] });
  const mix = questionMix(questions);
  assert.equal(mix.reduce((sum, m) => sum + m.count, 0), questions.length);
  assert.ok(mix.some((m) => m.label === 'Projects'));
});

test('silence reads as zero and a loud voice reads high', () => {
  assert.equal(loudness(new Uint8Array(64).fill(128)), 0);
  assert.ok(loudness(Uint8Array.from({ length: 64 }, (_, i) => (i % 2 ? 190 : 66))) > 60);
});

test('a follow-up question can be submitted', () => {
  const followUp = page.slice(page.indexOf('if (canFollowUp) {'), page.indexOf('if (index + 1 >= questions.length) {'));
  assert.match(followUp, /setSubmitting\(false\)/);
});

test('every role has 6, 8 and 10 different questions, even without a resume', async () => {
  const { ROLES } = await import('../src/services/aiInterviewer.ts');
  for (const { id } of ROLES) {
    for (const [level, count] of [['beginner', 6], ['intermediate', 8], ['advanced', 10]]) {
      const questions = buildInterview(id, level, { skills: [], projects: [] });
      assert.equal(new Set(questions.map((x) => x.question)).size, count, `${id} ${level}`);
      assert.equal(new Set(questions.map((x) => x.id)).size, count, `${id} ${level} ids`);
    }
  }
});

test('"Education: B.Tech CSE" on one line is read as the degree only', async () => {
  const { extractResumeProfile } = await import('../src/services/aiInterviewer.ts');
  assert.equal(extractResumeProfile('Skills: Python\nEducation: B.Tech CSE').education[0].degree, 'B.Tech CSE');
});
