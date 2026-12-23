import { AI_API_BASE_URL } from '@/config/api';
import { firebaseAuth } from '@/lib/firebase';

export interface TutorPayload {
  question: string;
  course_slug?: string;
  lesson_title?: string;
  lesson_content?: string;
  student_code?: string;
  mode?: string;
  language_style?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  use_rag?: boolean;
  trainer?: boolean;
}

export interface TutorSource {
  index: number;
  courseSlug: string;
  courseTitle: string;
  moduleTitle: string;
  lessonTitle: string;
  lessonId: string;
}

let warmed = false;
/** Wake Render free instance (30-60s cold start) as soon as tutor opens. */
export function warmUpAiTutor(): void {
  if (warmed) return;
  warmed = true;
  fetch(`${AI_API_BASE_URL}/health`, { method: 'GET' }).catch(() => {
    warmed = false;
  });
}

export async function askAiTutor(
  payload: TutorPayload,
  onSlow?: () => void
): Promise<{ answer: string; provider: string; sources: TutorSource[] }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await firebaseAuth?.currentUser?.getIdToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  } catch {}
  const slowTimer = onSlow ? window.setTimeout(onSlow, 4000) : undefined;
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 90000);
    let res: Response;
    try {
      res = await fetch(`${AI_API_BASE_URL}/ai/tutor`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } finally {
      window.clearTimeout(timeout);
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 429) throw new Error('rate-limit');
    if (!res.ok) throw new Error(`http-${res.status}`);
    if (!data?.answer) throw new Error('empty');
    return {
      answer: String(data.answer),
      provider: String(data.provider || 'gemini'),
      sources: Array.isArray(data.sources) ? data.sources : [],
    };
  } finally {
    if (slowTimer) window.clearTimeout(slowTimer);
  }
}
