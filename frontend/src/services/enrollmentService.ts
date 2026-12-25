import { API_BASE_URL, API_CONFIGURED, ensureJsonResponse } from '@/config/api';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export interface EnrollmentRecord {
  id: string;
  studentId: string;
  courseId: string;
  courseTitle?: string;
  paymentId?: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | 'COMPLETED';
  accessType: 'PAID' | 'FREE';
  enrolledAt: string;
  progressPercentage?: number;
  /** Enrollment is permanent: once enrolled, lifetime access, never expires. */
  lifetimeAccess: true;
  accessExpiresAt: null;
}


// Legacy course id/slug aliases: an enrollment saved under any alias is the
// same course forever (lifetime access must not break on id/slug mismatch).
const COURSE_ALIASES: Record<string, string[]> = {
  'c-programming': ['c-programming-course-id'],
  'linux-systems-administration-mastery': ['course_linux_101', '1'],
  'kubernetes-complete-course': ['kubernetes-complete-course-beginner-to-advanced'],
  'git-github-mastery': ['git-github-mastery-course-id'],
};
export function courseIdAliases(courseId: string): Set<string> {
  const target = String(courseId || '').toLowerCase().trim();
  const out = new Set([target].filter(Boolean));
  for (const [k, v] of Object.entries(COURSE_ALIASES)) {
    if (target === k || v.includes(target)) { out.add(k); v.forEach((x) => out.add(x)); }
  }
  return out;
}
/** Lifetime access: only an explicit cancellation/refund ends enrollment.
 *  Expiry/subscription fields on legacy rows are ignored on purpose. */
export function isLifetimeEnrollment(row: any): boolean {
  const status = String(row?.status || 'active').toLowerCase();
  return !['cancelled', 'canceled', 'refunded', 'revoked'].includes(status);
}
function rowMatchesCourse(row: any, aliases: Set<string>): boolean {
  return [row?.course_id, row?.course_slug, row?.courseId, row?.courseSlug]
    .some((v) => v != null && aliases.has(String(v).toLowerCase().trim()));
}

export class EnrollmentService {
  /**
   * Fetch all courses enrolled by the authenticated student
   */
  async fetchMyCourses(studentId: string, token?: string): Promise<EnrollmentRecord[]> {
    const firestoreCourses = await this.fetchMyCoursesFromFirestore(studentId);
    if (!API_CONFIGURED) return firestoreCourses;
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (studentId) headers['x-user-id'] = studentId;

      const res = await fetch(`${API_BASE_URL}/enrollments/my-courses`, { headers });
      ensureJsonResponse(res, 'Enrollment API');
      const data = await res.json();
      if (data.success && Array.isArray(data.enrollments)) {
        const merged = new Map<string, EnrollmentRecord>();
        [...firestoreCourses, ...data.enrollments].forEach((r: EnrollmentRecord) => {
          if (r?.courseId && isLifetimeEnrollment(r)) merged.set(String(r.courseId), { ...r, lifetimeAccess: true, accessExpiresAt: null });
        });
        return [...merged.values()];
      }
      return firestoreCourses;
    } catch (err) {
      console.warn('[EnrollmentService] fetchMyCourses error:', err);
      return firestoreCourses;
    }
  }

  /**
   * Check enrollment status for a specific course
   */
  async checkCourseEnrollment(
    courseId: string,
    studentId: string,
    token?: string
  ): Promise<{ isEnrolled: boolean; enrollment?: EnrollmentRecord; serverVerified?: boolean }> {
    // Firestore is where checkout actually writes enrollment. The backend
    // (when deployed) may not know about it yet, so a backend "not enrolled"
    // must never override a Firestore enrollment — that was kicking students
    // out of the player right after enrolling. Union both sources.
    const firestoreResult = await this.checkFirestoreEnrollment(courseId, studentId);
    if (firestoreResult.isEnrolled) return firestoreResult;
    if (!API_CONFIGURED) return firestoreResult;
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (studentId) headers['x-user-id'] = studentId;
      const res = await fetch(`${API_BASE_URL}/enrollments/${courseId}`, { headers });
      if (!res.ok) return { isEnrolled: false, serverVerified: firestoreResult.serverVerified };
      ensureJsonResponse(res, 'Enrollment API');
      const data = await res.json();
      if (data.success && data.isEnrolled) {
        return { isEnrolled: true, enrollment: data.enrollment, serverVerified: true };
      }
      // Only "verified not enrolled" when Firestore also answered cleanly.
      return { isEnrolled: false, serverVerified: firestoreResult.serverVerified === true };
    } catch {
      return { isEnrolled: false, serverVerified: firestoreResult.serverVerified };
    }
  }

  /** Firestore is the enrollment source of truth when no backend is deployed. */
  private async checkFirestoreEnrollment(courseId: string, studentId: string) {
    if (!db || !studentId || studentId === 'default_student') return { isEnrolled: false, serverVerified: false };
    try {
      const aliases = courseIdAliases(courseId);
      let row: any = null;
      for (const alias of aliases) {
        const direct = await getDoc(doc(db, 'enrollments', `${studentId}_${alias}`));
        if (direct.exists()) { row = direct.data(); break; }
      }
      if (!row) {
        const snap = await getDocs(query(collection(db, 'enrollments'), where('user_id', '==', studentId)));
        row = snap.docs.map((d) => d.data() as any).find((r) => rowMatchesCourse(r, aliases)) || null;
      }
      if (row && isLifetimeEnrollment(row)) {
        return { isEnrolled: true, serverVerified: true, enrollment: {
          id: `${studentId}_${row.course_id || courseId}`, studentId, courseId: row.course_id || courseId,
          courseTitle: row.course_title, paymentId: row.payment_id || undefined,
          status: (row.completed === true || Number(row.progress ?? row.progressPercentage ?? row.progress_percentage ?? 0) >= 100 ? 'COMPLETED' : 'ACTIVE') as 'ACTIVE' | 'COMPLETED', accessType: row.access_type === 'PAID' ? 'PAID' as const : 'FREE' as const,
          enrolledAt: row.enrolled_at || new Date().toISOString(), progressPercentage: Number(row.progress ?? row.progressPercentage ?? row.progress_percentage ?? 0) || 0,
          lifetimeAccess: true as const, accessExpiresAt: null,
        }};
      }
      return { isEnrolled: false, serverVerified: true };
    } catch { return { isEnrolled: false, serverVerified: false }; }
  }

  private async fetchMyCoursesFromFirestore(studentId: string): Promise<EnrollmentRecord[]> {
    if (!db || !studentId || studentId === 'default_student') return [];
    try {
      const snap = await getDocs(query(collection(db, 'enrollments'), where('user_id', '==', studentId)));
      return snap.docs.map((d) => { const r = d.data() as any; if (!isLifetimeEnrollment(r)) return null; return {
        id: d.id, studentId, courseId: r.course_id || r.course_slug, courseTitle: r.course_title,
        paymentId: r.payment_id || undefined, status: (r.completed === true || Number(r.progress ?? r.progressPercentage ?? r.progress_percentage ?? 0) >= 100 ? 'COMPLETED' : 'ACTIVE') as 'ACTIVE' | 'COMPLETED',
        accessType: r.access_type === 'PAID' ? 'PAID' as const : 'FREE' as const,
        enrolledAt: r.enrolled_at || new Date().toISOString(), progressPercentage: Number(r.progress ?? r.progressPercentage ?? r.progress_percentage ?? 0) || 0,
        lifetimeAccess: true as const, accessExpiresAt: null,
      };}).filter((r): r is EnrollmentRecord => !!r && !!r.courseId);
    } catch { return []; }
  }

  /**
   * Verify course access permissions
   */
  async verifyCourseAccess(
    courseId: string,
    studentId: string,
    token?: string
  ): Promise<{ hasAccess: boolean; message?: string }> {
    const res = await this.checkCourseEnrollment(courseId, studentId, token);
    return {
      hasAccess: res.isEnrolled,
      message: res.isEnrolled ? undefined : 'Please enroll to access this course.',
    };
  }
}

export const enrollmentService = new EnrollmentService();
