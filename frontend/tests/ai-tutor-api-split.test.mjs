import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(here, rel), 'utf8');

const NEW_URL = 'https://kaizenq-ai-tutor.onrender.com';
const OLD_URL = 'https://lms-platform-qhkw.onrender.com';

test('tutor/assistant base defaults to the new own-RAG backend', () => {
  const api = read('../src/config/api.ts');
  assert.match(api, /VITE_AI_TUTOR_API_URL/);
  assert.ok(api.includes(`DEFAULT_AI_TUTOR_API_URL = '${NEW_URL}'`));
  // Original base (payments/coupons/course AI) is unchanged.
  assert.ok(api.includes(`DEFAULT_AI_API_URL = '${OLD_URL}'`));
});

test('aiTutorService calls only the tutor base', () => {
  const svc = read('../src/services/aiTutorService.ts');
  assert.ok(svc.includes('AI_TUTOR_API_BASE_URL}/ai/tutor'));
  assert.ok(svc.includes('AI_TUTOR_API_BASE_URL}/health'));
  assert.ok(!/(?<!TUTOR_)AI_API_BASE_URL/.test(svc.replaceAll('AI_TUTOR_API_BASE_URL', '')));
  assert.ok(!svc.includes(OLD_URL));
});

test('payments, coupons and course AI still use the original base', () => {
  assert.ok(read('../src/services/paymentService.ts').includes('AI_API_BASE_URL}/payments/verify-signature'));
  assert.ok(read('../src/services/couponService.ts').includes('AI_API_BASE_URL}/coupons/validate'));
  assert.ok(read('../src/services/courseAiService.ts').includes('AI_API_BASE_URL'));
  for (const rel of ['../src/services/paymentService.ts', '../src/services/couponService.ts', '../src/services/courseAiService.ts']) {
    assert.ok(!read(rel).includes('AI_TUTOR_API_BASE_URL'), rel);
  }
});

test('warm-up and CSP cover the new tutor domain, old domain kept', () => {
  assert.ok(read('../src/main.tsx').includes(`${NEW_URL}/health`));
  for (const rel of ['../../vercel.json', '../vercel.json']) {
    const cfg = read(rel);
    assert.ok(cfg.includes(NEW_URL), rel);
    assert.ok(cfg.includes(OLD_URL), rel);
  }
});
