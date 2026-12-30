import React, { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, Mic, Square, Video, Volume2 } from 'lucide-react';

export type PermState = 'idle' | 'prompt' | 'requesting' | 'granted' | 'denied' | 'unsupported';

export interface DeviceInfo {
  state: PermState;
  on: boolean;
  note: string;
  options: { id: string; label: string }[];
  selected: string;
  onSelect: (id: string) => void;
  onRequest: () => void;
}

interface DeviceCheckProps {
  camera: DeviceInfo;
  mic: DeviceInfo & { heard: boolean };
  speaker: { testing: boolean; tested: boolean; onTest: () => void };
  location: { state: PermState; text: string; onRequest: () => void };
  onEnableBoth: () => void;
}

type Tone = 'good' | 'bad' | 'wait';
const toneText: Record<Tone, string> = {
  good: 'text-emerald-700 dark:text-emerald-400',
  bad: 'text-red-700 dark:text-red-400',
  wait: 'text-slate-600 dark:text-slate-400',
};
const smallButton = 'min-h-11 shrink-0 touch-manipulation rounded-xl bg-indigo-50 px-4 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 disabled:opacity-60 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25';

function deviceStatus({ state, on }: DeviceInfo, missing: string): [Tone, string] {
  if (state === 'requesting') return ['wait', 'Choose “Allow” in the browser popup'];
  if (state === 'denied') return ['bad', 'Not working'];
  if (state === 'unsupported') return ['bad', missing];
  if (state === 'granted') return on ? ['good', 'Working'] : ['wait', 'Turned off'];
  return ['wait', 'Not checked yet'];
}

const Row: React.FC<{
  icon: React.ReactNode; label: string; tone: Tone; status: string;
  action?: React.ReactNode; children?: React.ReactNode;
}> = ({ icon, label, tone, status, action, children }) => (
  <li className="py-3">
    <div className="flex items-center gap-3">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${tone === 'good'
        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
        : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-slate-900 dark:text-white">{label}</span>
        <span role="status" className={`flex items-center gap-1 text-sm ${toneText[tone]}`}>
          {tone === 'good' && <CheckCircle2 size={14} aria-hidden />}{status}
        </span>
      </span>
      {action}
    </div>
    {children}
  </li>
);

const DevicePicker: React.FC<{ label: string; device: DeviceInfo }> = ({ label, device }) => device.options.length > 1 && device.state === 'granted' ? (
  <select aria-label={label} value={device.selected} onChange={(e) => device.onSelect(e.target.value)}
    className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
    {device.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
  </select>
) : null;

const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="mt-2 text-sm leading-relaxed text-red-700 dark:text-red-400">{children}</p>
);

/** Camera, mic, speaker and location, each with a real test. */
export const DeviceCheck: React.FC<DeviceCheckProps> = ({ camera, mic, speaker, location, onEnableBoth }) => {
  const waitingForVoice = mic.on && mic.state === 'granted' && !mic.heard;
  const [silent, setSilent] = useState(false);
  useEffect(() => {
    setSilent(false);
    if (!waitingForVoice) return;
    const timer = window.setTimeout(() => setSilent(true), 9000);
    return () => window.clearTimeout(timer);
  }, [waitingForVoice, mic.selected]);

  const [camTone, camStatus] = deviceStatus(camera, 'No camera found');
  let [micTone, micStatus] = deviceStatus(mic, 'No microphone found');
  if (waitingForVoice) { micTone = 'wait'; micStatus = silent ? 'We cannot hear you yet' : 'Say “hello” to test it'; }
  else if (mic.on && mic.heard && mic.state === 'granted') micStatus = 'We can hear you';

  const request = (device: DeviceInfo, name: string) => device.state === 'granted' ? undefined : (
    <button type="button" className={smallButton} onClick={device.onRequest} disabled={device.state === 'requesting'} aria-label={`Turn on ${name}`}>
      {device.state === 'denied' || device.state === 'unsupported' ? 'Try again' : 'Turn on'}
    </button>
  );
  const untouched = [camera, mic].every((d) => d.state === 'idle' || d.state === 'prompt');

  return (
    <div>
      {untouched && (
        <button type="button" onClick={onEnableBoth}
          className="mb-2 min-h-12 w-full touch-manipulation rounded-xl bg-indigo-600 px-4 font-semibold text-white transition-colors hover:bg-indigo-700">
          Enable camera and mic
        </button>
      )}
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        <Row icon={<Video size={20} />} label="Camera" tone={camTone} status={camStatus} action={request(camera, 'camera')}>
          {camera.note && <Note>{camera.note}</Note>}
          <DevicePicker label="Choose camera" device={camera} />
        </Row>
        <Row icon={<Mic size={20} />} label="Microphone" tone={micTone} status={micStatus} action={request(mic, 'microphone')}>
          {mic.note && mic.note !== camera.note && <Note>{mic.note}</Note>}
          {silent && <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Check that the mic is not muted on your device{mic.options.length > 1 ? ', or choose another one below' : ''}.</p>}
          <DevicePicker label="Choose microphone" device={mic} />
        </Row>
        <Row icon={<Volume2 size={20} />} label="Speaker" tone={speaker.tested && !speaker.testing ? 'good' : 'wait'}
          status={speaker.testing ? 'Ananya is speaking' : speaker.tested ? 'Test played' : 'Hear Ananya before you start'}
          action={(
            <button type="button" className={`${smallButton} flex items-center gap-2`} onClick={speaker.onTest}>
              {speaker.testing && <Square size={13} fill="currentColor" aria-hidden />}{speaker.testing ? 'Stop' : 'Test'}
            </button>
          )} />
        <Row icon={<MapPin size={20} />} label="Location (optional)" tone={location.state === 'granted' ? 'good' : 'wait'}
          status={location.text || (location.state === 'denied' ? 'Blocked, not needed' : location.state === 'requesting' ? 'Checking' : 'The interview works without it')}
          action={location.state === 'granted' || location.state === 'unsupported' ? undefined : (
            <button type="button" className={smallButton} onClick={location.onRequest} disabled={location.state === 'requesting'} aria-label="Share location">Allow</button>
          )} />
      </ul>
    </div>
  );
};
