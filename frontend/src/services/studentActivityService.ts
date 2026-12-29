/**
 * Records what a student does, for the admin's activity view.
 *
 * Each student has one Firestore document per day (`student_activity/{uid}_{date}`)
 * and repeated actions only raise a counter in it. That keeps writes small and
 * lets the admin read a month of history in about thirty documents.
 */
import { collection, doc, getDocs, increment, limit, query, setDoc, where } from 'firebase/firestore';
import { db, firebaseAuth } from '@/lib/firebase';
import { parseActivityDay, type ActivityDay, type ActivityEvent } from './activitySummary';

export * from './activitySummary';

const COLLECTION = 'student_activity';
const FLUSH_AFTER_SECONDS = 120;

/** Calendar date on the student's own clock, as YYYY-MM-DD. */
export const localDate = (date = new Date()): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** Firestore map keys must stay free of dots and slashes. */
const toKey = (text: string) => text.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 120) || 'item';

async function writeToday(fields: Record<string, unknown>): Promise<void> {
  const user = firebaseAuth?.currentUser;
  if (!db || !user) return;
  const date = localDate();
  try {
    await setDoc(
      doc(db, COLLECTION, `${user.uid}_${date}`),
      {
        user_id: user.uid,
        name: user.displayName || '',
        email: user.email || '',
        date,
        updated_at: new Date().toISOString(),
        ...fields,
      },
      { merge: true }
    );
  } catch (err) {
    // Tracking must never get in the way of learning.
    console.warn('[activity] Could not save activity', err);
  }
}

export function recordActivity(event: ActivityEvent): void {
  const entry: Record<string, unknown> = {
    type: event.type,
    ref: event.ref.slice(0, 200),
    title: event.title.slice(0, 200),
    count: increment(1),
    last_at: new Date().toISOString(),
  };
  if (event.course) entry.course = event.course.slice(0, 200);
  if (event.result) entry.result = event.result.slice(0, 200);
  void writeToday({ events: { [toKey(`${event.type}_${event.ref}`)]: entry } });
}

const unsaved = new Map<string, { title: string; seconds: number }>();

export function flushStudyTime(): void {
  if (unsaved.size === 0) return;
  let total = 0;
  const courses: Record<string, unknown> = {};
  for (const [key, { title, seconds }] of unsaved) {
    total += seconds;
    if (key) courses[toKey(key)] = { title, seconds: increment(seconds) };
  }
  unsaved.clear();
  void writeToday({ study_seconds: increment(total), ...(Object.keys(courses).length ? { courses } : {}) });
}

/** Adds active time. It is saved every two minutes and when the page is hidden. */
export function addStudySeconds(seconds: number, courseId = ''): void {
  if (!firebaseAuth?.currentUser) return;
  const entry = unsaved.get(courseId) || { title: courseId, seconds: 0 };
  entry.seconds += seconds;
  unsaved.set(courseId, entry);
  let total = 0;
  for (const item of unsaved.values()) total += item.seconds;
  if (total >= FLUSH_AFTER_SECONDS) flushStudyTime();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushStudyTime();
  });
}

/** Every recorded day for one student, newest first. */
export async function getStudentActivity(userId: string): Promise<ActivityDay[]> {
  if (!db) return [];
  const snap = await getDocs(query(collection(db, COLLECTION), where('user_id', '==', userId)));
  return snap.docs.map((d) => parseActivityDay(d.data())).sort((a, b) => b.date.localeCompare(a.date));
}

/** Everyone who was active on one day, busiest first. */
export async function getActivityForDate(date = localDate()): Promise<ActivityDay[]> {
  if (!db) return [];
  const snap = await getDocs(query(collection(db, COLLECTION), where('date', '==', date), limit(300)));
  return snap.docs
    .map((d) => parseActivityDay(d.data()))
    .sort((a, b) => b.studySeconds - a.studySeconds || b.entries.length - a.entries.length);
}
