import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const svc = readFileSync(new URL('../src/services/azureVoice.ts', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/pages/dashboard/AiInterviewerPage.tsx', import.meta.url), 'utf8');

test('azure voice goes through backend proxy, no key in frontend', () => {
  assert.ok(svc.includes('AI_TUTOR_API_BASE_URL}/ai/tts'));
  assert.ok(!/AZURE_SPEECH_KEY|Ocp-Apim|subscription.*key/i.test(svc));
  assert.ok(!/AZURE_SPEECH_KEY/.test(page));
});

test('fallback to browser female voice on azure failure', () => {
  assert.ok(svc.includes('azureUnavailable'));
  // Slower-repeat requests use the browser voice so rate can change;
  // normal lines try Azure first, then fall back to browser female voice.
  assert.ok(page.includes("tryAzureSpeak(rateScale < 0.9 ? '' : text)"));
  assert.ok(page.includes('speakBrowser(text, onDone, preferredURI, rateScale)'));
  assert.ok(page.includes('stopAzureSpeak()'));
});

test('common lines cached in browser', () => {
  assert.ok(svc.includes('blobCache'));
});
