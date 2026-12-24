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
}

export class EnrollmentService {
  /**
   * Fetch all courses enrolled by the authenticated student
   */
  async fetchMyCourses(studentId: string, token?: string): Promise<EnrollmentRecord[]> {
    if (!API_CONFIGURED) return this.fetchMyCoursesFromFirestore(studentId);
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (studentId) headers['x-user-id'] = studentId;

      const res = await fetch(`${API_BASE_URL}/enrollments/my-courses`, { headers });
      ensureJsonResponse(res, 'Enrollment API');
      const data = await res.json();
      if (data.success && Array.isArray(data.enrollments)) {
        return data.enrollments;
      }
      return [];
    } catch (err) {
      console.warn('[EnrollmentService] fetchMyCourses error:', err);
      return [];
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
    if (!API_CONFIGURED) return this.checkFirestoreEnrollment(courseId, studentId);
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (studentId) headers['x-user-id'] = studentId;

      const res = await fetch(`${API_BASE_URL}/enrollments/${courseId}`, { headers });
      if (!res.ok) {
        return { isEnrolled: false, serverVerified: false };
      }
      ensureJsonResponse(res, 'Enrollment API');
      const data = await res.json();
      return {
        isEnrolled: Boolean(data.success && data.isEnrolled),
        enrollment: data.enrollment,
        serverVerified: true,
      };
    } catch {
      return { isEnrolled: false, serverVerified: false };
    }
  }


  /** Firestore is the enrollment source of truth when no backend is deployed. */
  private async checkFirestoreEnrollment(courseId: string, studentId: string) {
    if (!db || !studentId || studentId === 'default_student') return { isEnrolled: false, serverVerified: false };
    try {
      const direct = await getDoc(doc(db, 'enrollments', `${studentId}_${courseId}`));
      let row: any = direct.exists() ? direct.data() : null;
      if (!row) {
        const snap = await getDocs(query(collection(db, 'enrollments'), where('user_id', '==', studentId)));
        const hit = snap.docs.map((d) => d.data() as any).find((r) => String(r.course_id) === String(courseId) || String(r.course_slug) === String(courseId));
        row = hit || null;
      }
      if (row && String(row.status || 'active').toLowerCase() !== 'cancelled') {
        return { isEnrolled: true, serverVerified: true, enrollment: {
          id: `${studentId}_${row.course_id || courseId}`, studentId, courseId: row.course_id || courseId,
          courseTitle: row.course_title, paymentId: row.payment_id || undefined,
          status: (row.completed === true || Number(row.progress ?? row.progressPercentage ?? row.progress_percentage ?? 0) >= 100 ? 'COMPLETED' : 'ACTIVE') as 'ACTIVE' | 'COMPLETED', accessType: row.access_type === 'PAID' ? 'PAID' as const : 'FREE' as const,
          enrolledAt: row.enrolled_at || new Date().toISOString(), progressPercentage: Number(row.progress ?? row.progressPercentage ?? row.progress_percentage ?? 0) || 0,
        }};
      }
      return { isEnrolled: false, serverVerified: true };
    } catch { return { isEnrolled: false, serverVerified: false }; }
  }

  private async fetchMyCoursesFromFirestore(studentId: string): Promise<EnrollmentRecord[]> {
    if (!db || !studentId || studentId === 'default_student') return [];
    try {
      const snap = await getDocs(query(collection(db, 'enrollments'), where('user_id', '==', studentId)));
      return snap.docs.map((d) => { const r = d.data() as any; return {
        id: d.id, studentId, courseId: r.course_id || r.course_slug, courseTitle: r.course_title,
        paymentId: r.payment_id || undefined, status: (r.completed === true || Number(r.progress ?? r.progressPercentage ?? r.progress_percentage ?? 0) >= 100 ? 'COMPLETED' : 'ACTIVE') as 'ACTIVE' | 'COMPLETED',
        accessType: r.access_type === 'PAID' ? 'PAID' as const : 'FREE' as const,
        enrolledAt: r.enrolled_at || new Date().toISOString(), progressPercentage: Number(r.progress ?? r.progressPercentage ?? r.progress_percentage ?? 0) || 0,
      };}).filter((r) => r.courseId);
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
    if (!API_CONFIGURED) {
      return { hasAccess: false, message: 'Enrollment service is not configured on this deployment.' };
    }
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      if (studentId) headers['x-user-id'] = studentId;

      const res = await fetch(`${API_BASE_URL}/enrollments/${courseId}/access`, { headers });
      ensureJsonResponse(res, 'Enrollment API');
      const data = await res.json();
      return {
        hasAccess: Boolean(data.success && data.hasAccess),
        message: data.message,
      };
    } catch (err) {
      return { hasAccess: false, message: 'Connection error' };
    }
  }
}

export const enrollmentService = new EnrollmentService();
