import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, setDoc, updateDoc, where,
  type QueryConstraint,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

export interface SubmittedFile {
  name: string;
  size: number;
  type: string;
  /** Firebase Storage path. Missing on old records, whose files were never uploaded. */
  path?: string;
}

export interface RubricCriteria {
  score: number;
  maxScore: number;
}

export interface RubricScores {
  codeQuality: RubricCriteria;
  documentation: RubricCriteria;
  uiUx: RubricCriteria;
  functionality: RubricCriteria;
  testing: RubricCriteria;
}

export interface TimelineEvent {
  status: 'Draft Saved' | 'Submitted' | 'Resubmitted' | 'Reviewed' | 'Graded' | 'Resubmission Required';
  timestamp: string;
  user: string;
  comment?: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  courseId: string;
  courseTitle?: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentAvatar?: string;
  files: SubmittedFile[];
  comments: string;
  status: 'Not Started' | 'Draft Saved' | 'Submitted' | 'Under Review' | 'Graded' | 'Resubmission Required';
  submittedAt?: string;
  gradedAt?: string;
  marksObtained?: number | null;
  marksMax: number;
  passingMarks: number;
  feedback?: string;
  rubricScores?: RubricScores;
  history: TimelineEvent[];
  isLate: boolean;
}

/** Assignment submissions, shared between the student and the admin through Firestore. */
const COLLECTION = 'assignment_submissions';

export interface AssignmentRef {
  assignmentId: string;
  assignmentTitle: string;
  courseId: string;
  courseTitle?: string;
  marksMax: number;
  passingMarks: number;
}

export interface StudentInfo {
  uid: string;
  fullName: string;
  email: string;
  photoURL?: string;
}

const safe = (text: string) => text.replace(/[^A-Za-z0-9_.-]+/g, '_');

export const submissionId = (uid: string, courseId: string, assignmentId: string) =>
  `${uid}_${safe(courseId)}_${safe(assignmentId)}`;

const requireDb = () => {
  if (!db) throw new Error('The database is not connected.');
  return db;
};

const fromDoc = (id: string, data: any): AssignmentSubmission => ({
  ...data,
  id,
  files: data.files || [],
  history: data.history || [],
  comments: data.comments || '',
});

/** Firestore rejects undefined values. */
const withoutUndefined = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

class AssignmentService {
  async getStudentSubmission(
    uid: string,
    courseId: string,
    assignmentId: string
  ): Promise<AssignmentSubmission | null> {
    const snap = await getDoc(doc(requireDb(), COLLECTION, submissionId(uid, courseId, assignmentId)));
    return snap.exists() ? fromDoc(snap.id, snap.data()) : null;
  }

  /** Lesson ids repeat between courses, so the course has to match too. */
  async getSubmissionsForAssignment(assignmentId: string, courseId: string): Promise<AssignmentSubmission[]> {
    const all = await this.list(where('assignmentId', '==', assignmentId));
    return all.filter((s) => s.courseId === courseId);
  }

  async getSubmissionsForStudent(uid: string): Promise<AssignmentSubmission[]> {
    return this.list(where('user_id', '==', uid));
  }

  async getRecentSubmissions(max = 200): Promise<AssignmentSubmission[]> {
    return this.list(orderBy('updated_at', 'desc'), limit(max));
  }

  private async list(...constraints: QueryConstraint[]) {
    const snap = await getDocs(query(collection(requireDb(), COLLECTION), ...constraints));
    return snap.docs
      .map((d) => fromDoc(d.id, d.data()))
      .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
  }

  /** Uploads one file and returns the record to store with the submission. */
  async uploadFile(
    uid: string,
    assignment: Pick<AssignmentRef, 'courseId' | 'assignmentId'>,
    file: File,
    onProgress: (percent: number) => void
  ): Promise<SubmittedFile> {
    const [{ ref, uploadBytesResumable }, { firebaseStorage }] = await Promise.all([
      import('firebase/storage'),
      import('@/lib/firebaseStorage'),
    ]);
    if (!firebaseStorage) throw new Error('File storage is not connected.');
    const folder = `${safe(assignment.courseId)}_${safe(assignment.assignmentId)}`;
    const path = `assignment-submissions/${uid}/${folder}/${Date.now()}_${safe(file.name)}`;
    const type = file.type || 'application/octet-stream';
    const task = uploadBytesResumable(ref(firebaseStorage, path), file, {
      contentType: type,
      // Opens as a download, so an uploaded page can never run in the browser.
      contentDisposition: 'attachment',
    });
    task.on('state_changed', (s) => onProgress(Math.round((s.bytesTransferred / s.totalBytes) * 100)));
    await task;
    return { name: file.name, size: file.size, type, path };
  }

  async getFileUrl(file: SubmittedFile): Promise<string> {
    if (!file.path) throw new Error('This file was not uploaded.');
    const [{ ref, getDownloadURL }, { firebaseStorage }] = await Promise.all([
      import('firebase/storage'),
      import('@/lib/firebaseStorage'),
    ]);
    if (!firebaseStorage) throw new Error('File storage is not connected.');
    return getDownloadURL(ref(firebaseStorage, file.path));
  }

  saveDraft(assignment: AssignmentRef, student: StudentInfo, files: SubmittedFile[], comments: string) {
    return this.save(assignment, student, files, comments, 'Draft Saved', false);
  }

  submitAssignment(
    assignment: AssignmentRef,
    student: StudentInfo,
    files: SubmittedFile[],
    comments: string,
    dueDate?: string
  ) {
    const isLate = Boolean(dueDate) && new Date() > new Date(dueDate as string);
    return this.save(assignment, student, files, comments, 'Submitted', isLate);
  }

  private async save(
    assignment: AssignmentRef,
    student: StudentInfo,
    files: SubmittedFile[],
    comments: string,
    status: 'Draft Saved' | 'Submitted',
    isLate: boolean
  ): Promise<AssignmentSubmission> {
    const previous = await this.getStudentSubmission(student.uid, assignment.courseId, assignment.assignmentId);
    const now = new Date().toISOString();
    const isResubmission = status === 'Submitted' && Boolean(previous?.submittedAt);
    const id = submissionId(student.uid, assignment.courseId, assignment.assignmentId);
    // Saving again after submitting must not turn handed-in work back into a draft.
    const nextStatus = previous?.status === 'Submitted' ? 'Submitted' : status;
    const submission: AssignmentSubmission = withoutUndefined({
      ...previous,
      ...assignment,
      id,
      studentId: student.uid,
      studentName: student.fullName,
      studentEmail: student.email,
      studentAvatar: student.photoURL,
      files,
      comments,
      status: nextStatus,
      submittedAt: status === 'Submitted' ? now : previous?.submittedAt,
      isLate: status === 'Submitted' ? isLate : previous?.isLate ?? false,
      history: [
        ...(previous?.history || []),
        { status: isResubmission ? 'Resubmitted' : status, timestamp: now, user: student.fullName },
      ],
    } as AssignmentSubmission);
    await setDoc(doc(requireDb(), COLLECTION, id), { ...submission, user_id: student.uid, updated_at: now });
    return submission;
  }

  async gradeSubmission(
    submission: AssignmentSubmission,
    grade: {
      marks: number;
      feedback: string;
      rubricScores?: RubricScores;
      status: 'Graded' | 'Resubmission Required';
    },
    graderName: string
  ): Promise<void> {
    const now = new Date().toISOString();
    await updateDoc(
      doc(requireDb(), COLLECTION, submission.id),
      withoutUndefined({
        status: grade.status,
        marksObtained: grade.status === 'Graded' ? grade.marks : null,
        feedback: grade.feedback,
        rubricScores: grade.rubricScores,
        gradedAt: now,
        updated_at: now,
        history: [...submission.history, { status: grade.status, timestamp: now, user: graderName }],
      })
    );
  }
}

export const assignmentService = new AssignmentService();
