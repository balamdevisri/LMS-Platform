import type { InterviewQuestion } from './aiInterviewer';

/** What the student will be able to do if they join right now. */
export interface JoinState {
  cameraOn: boolean;
  micOn: boolean;
  voiceOn: boolean;
  /** The browser can turn speech into text. */
  canTranscribe: boolean;
  hasResume: boolean;
}

export function joinNotes({ cameraOn, micOn, voiceOn, canTranscribe, hasResume }: JoinState): string[] {
  const notes: string[] = [];
  if (!canTranscribe) notes.push('This browser cannot turn speech into text, so you will type your answers. Chrome supports both.');
  else if (!micOn) notes.push('Your mic is off. You can type your answers, or turn it on now.');
  if (!voiceOn) notes.push('Ananya’s voice is off. You will read the questions.');
  if (!cameraOn) notes.push('Your camera is off. You can still join.');
  if (!hasResume) notes.push('Without a resume, the questions cover only the role you picked.');
  return notes;
}

const SOURCE_LABELS: Record<string, string> = {
  role: 'Role',
  skill: 'Skills',
  project: 'Projects',
  achievement: 'Achievements',
  experience: 'Experience',
  education: 'Education',
  strength: 'Strengths',
};

/** How many questions come from each part, without giving the questions away. */
export function questionMix(questions: Pick<InterviewQuestion, 'source'>[]): { label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const { source } of questions) {
    const label = SOURCE_LABELS[source] || 'Other';
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  return [...counts].map(([label, count]) => ({ label, count }));
}

/** Loudness from 0 to 100 for one block of samples centred on 128. */
export function loudness(samples: Uint8Array): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (const s of samples) { const v = (s - 128) / 128; sum += v * v; }
  return Math.min(100, Math.round(Math.sqrt(sum / samples.length) * 320));
}
