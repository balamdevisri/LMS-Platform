import { addDoc, collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export interface QuizAttemptInput {
  uid?: string; email?: string; name?: string;
  courseSlug: string; courseTitle?: string; moduleTitle: string;
  score: number; total: number; answered: number;
}

export async function recordQuizAttempt(a: QuizAttemptInput): Promise<void> {
  const record = { ...a, user_id: a.uid || 'guest', createdAt: new Date().toISOString() };
  try {
    const raw = localStorage.getItem('kaizenq_quiz_attempts');
    const list = raw ? JSON.parse(raw) : [];
    list.push(record);
    localStorage.setItem('kaizenq_quiz_attempts', JSON.stringify(list.slice(-200)));
  } catch {}
  if (!db || !a.uid) return;
  try {
    await addDoc(collection(db, 'quizAttempts'), { ...record, created_at: serverTimestamp() });
  } catch (e) { console.warn('[quizTracking] attempt save failed', e); }
}

export async function recordCourseFollow(uid: string | undefined, email: string | undefined, name: string | undefined, courseSlug: string, courseTitle?: string): Promise<void> {
  if (!db || !uid || !courseSlug) return;
  try {
    await setDoc(doc(db, 'courseFollowers', `${uid}_${courseSlug}`), {
      user_id: uid, email: email || '', name: name || '', courseSlug, courseTitle: courseTitle || courseSlug,
      lastSeenAt: new Date().toISOString(), updated_at: serverTimestamp(),
    }, { merge: true });
  } catch (e) { console.warn('[quizTracking] follow save failed', e); }
}
