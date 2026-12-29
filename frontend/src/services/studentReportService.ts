/** Gathers everything the admin needs to know about one student. */
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { assignmentService, type AssignmentSubmission } from './assignmentService';
import { mergeCourses, toText, type ActivityDay, type CourseProgress } from './activitySummary';
import { getStudentActivity } from './studentActivityService';

export interface QuizResult {
  id: string;
  topic: string;
  course: string;
  score: number;
  total: number;
  at: string;
}

export interface StudentReport {
  assignments: AssignmentSubmission[];
  quizzes: QuizResult[];
  courses: CourseProgress[];
  days: ActivityDay[];
  /** Parts that could not be read, so they are not mistaken for "nothing done". */
  failed: string[];
}

async function rowsFor(name: string, uid: string): Promise<any[]> {
  if (!db) throw new Error('The database is not connected.');
  const snap = await getDocs(query(collection(db, name), where('user_id', '==', uid)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getStudentReport(uid: string): Promise<StudentReport> {
  const { resolveCourseSlug } = await import('./courseService');
  const failed: string[] = [];
  const read = async <T,>(label: string, job: Promise<T[]>): Promise<T[]> => {
    try {
      return await job;
    } catch (err) {
      console.warn(`[studentReport] Could not read ${label}`, err);
      failed.push(label);
      return [];
    }
  };
  const [assignments, quizzes, enrollments, progress, days] = await Promise.all([
    read('assignments', assignmentService.getSubmissionsForStudent(uid)),
    read('quizzes', rowsFor('quizAttempts', uid)),
    read('enrolments', rowsFor('enrollments', uid)),
    read('lesson progress', rowsFor('learning_progress', uid)),
    read('daily activity', getStudentActivity(uid)),
  ]);
  return {
    assignments,
    quizzes: quizzes
      .map((q: any) => ({
        id: q.id,
        topic: q.moduleTitle || 'Quiz',
        course: q.courseTitle || q.courseSlug || '',
        score: Number(q.score) || 0,
        total: Number(q.total) || 0,
        at: toText(q.createdAt || q.created_at),
      }))
      .sort((a, b) => b.at.localeCompare(a.at)),
    courses: mergeCourses(enrollments, progress, resolveCourseSlug),
    days,
    failed,
  };
}
