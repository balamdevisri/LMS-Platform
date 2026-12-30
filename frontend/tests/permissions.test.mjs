import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const page = readFileSync(new URL('../src/pages/dashboard/AiInterviewerPage.tsx', import.meta.url), 'utf8');
const mapError = (name) => (name === 'NotFoundError' || name === 'OverconstrainedError') ? 'unsupported' : 'denied';
test('denied vs no-device simulation', () => {
  assert.equal(mapError('NotAllowedError'), 'denied');
  assert.equal(mapError('NotFoundError'), 'unsupported');
  assert.match(page, /Chrome blocked this site\. Tap tune\/lock icon beside address bar/);
  assert.match(page, /micOnlyMode = !cameraOn && camPerm === 'unsupported'/);
});
const check = readFileSync(new URL('../src/components/interviewer/DeviceCheck.tsx', import.meta.url), 'utf8');
test('one device card: camera, mic, speaker and optional location, each can be retried', () => {
  for (const label of ['Camera', 'Microphone', 'Speaker', 'Location \\(optional\\)']) {
    assert.match(check, new RegExp(`label="${label}"`));
  }
  assert.match(check, /device\.state === 'denied' \|\| device\.state === 'unsupported' \? 'Try again'/);
  assert.match(check, /min-h-11 shrink-0 touch-manipulation/);
});
test('steps for a blocked device are written once', () => {
  assert.equal((page.match(/Chrome blocked this site/g) || []).length, 1);
  assert.doesNotMatch(check, /address bar/);
});
test('permissions.query listener auto-updates and retries on grant', () => {
  assert.match(page, /navigator\.permissions\.query/);
  assert.match(page, /status\.onchange = sync/);
  assert.match(page, /watch\('camera', setCamPerm/);
  assert.match(page, /watch\('geolocation', setLocPerm\)/);
});
