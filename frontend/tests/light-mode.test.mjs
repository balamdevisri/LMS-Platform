import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/pages/dashboard/AiInterviewerPage.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/index.css', import.meta.url), 'utf8');

test('AI Interviewer lobby is light in light mode, dark only via dark: variants', () => {
  assert.match(page, /bg-white text-slate-900[^"]*dark:bg-zinc-950/);
  assert.match(page, /from-indigo-100 via-sky-50 to-slate-200/);
  assert.match(page, /border-amber-300 bg-amber-50[^"]*text-amber-900/);
  assert.doesNotMatch(page, /rounded-3xl bg-zinc-950/);
});

test('professional light palette present, dark untouched marker', () => {
  assert.match(css, /Professional Light Mode/);
  assert.match(css, /html:not\(\.dark\) body/);
  assert.match(css, /--color-text-main: #0F172A/);
});
