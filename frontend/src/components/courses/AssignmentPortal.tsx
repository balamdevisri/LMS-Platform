import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, FileText, Search, UploadCloud, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { assignmentService } from '@/services/assignmentService';
import type { AssignmentSubmission, RubricScores, SubmittedFile } from '@/services/assignmentService';
import { resolveCourseSlug } from '@/services/courseService';
import { recordActivity } from '@/services/studentActivityService';
import { SubmissionStatus } from './SubmissionStatus';

interface AssignmentPortalProps {
  assignmentId: string;
  assignmentTitle: string;
  courseId: string;
  courseTitle?: string;
  dueDate?: string;
  maxMarks?: number;
  passingMarks?: number;
  instructions?: string;
  description?: string;
  allowedTypes?: string[];
  maxFileSizeMB?: number;
  estTime?: string;
  onClose?: () => void;
  /** Submission to show first in the grading view. */
  initialSubmissionId?: string;
  /** Called after the student's work is saved as submitted. */
  onSubmitted?: () => void;
}

const DEFAULT_TYPES = ['.pdf', '.docx', '.pptx', '.zip', '.sh', '.js', '.py', '.java', '.c', '.cpp', '.sql', '.txt', '.png', '.jpg'];

const RUBRIC: { key: keyof RubricScores; label: string }[] = [
  { key: 'functionality', label: 'Works correctly' },
  { key: 'codeQuality', label: 'Quality of the work' },
  { key: 'documentation', label: 'Explanation and notes' },
  { key: 'uiUx', label: 'Presentation' },
  { key: 'testing', label: 'Testing' },
];
const RUBRIC_MAX = 20;

const PRIMARY = 'rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 text-sm font-medium text-white cursor-pointer disabled:opacity-50 disabled:cursor-default';
const SECONDARY = 'rounded-lg border border-slate-300 dark:border-slate-600 px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 disabled:cursor-default';
const INPUT = 'block w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white';
const LABEL = 'block text-sm font-medium text-slate-900 dark:text-white';
const MUTED = 'text-sm text-slate-600 dark:text-slate-400';

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '';

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

async function openFile(file: SubmittedFile) {
  try {
    const link = document.createElement('a');
    link.href = await assignmentService.getFileUrl(file);
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    link.click();
  } catch (err) {
    console.error('[AssignmentPortal] File not available', err);
    toast.error(`"${file.name}" is not available.`);
  }
}

const FileRow: React.FC<{ file: SubmittedFile; onRemove?: () => void }> = ({ file, onRemove }) => (
  <li className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2.5">
    <FileText className="w-5 h-5 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden />
    <span className="min-w-0 flex-1 truncate text-sm text-slate-900 dark:text-white">{file.name}</span>
    <span className="shrink-0 text-sm text-slate-500 dark:text-slate-400">{formatSize(file.size)}</span>
    <button
      type="button"
      onClick={() => (onRemove ? onRemove() : void openFile(file))}
      aria-label={onRemove ? `Remove ${file.name}` : `Download ${file.name}`}
      className="shrink-0 rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
    >
      {onRemove ? <X className="w-4 h-4" aria-hidden /> : <Download className="w-4 h-4" aria-hidden />}
    </button>
  </li>
);

const LoadError: React.FC<{ onRetry: () => void }> = ({ onRetry }) => (
  <p role="alert" className="p-6 text-sm text-rose-800 dark:text-rose-300">
    This assignment could not be loaded.{' '}
    <button type="button" onClick={onRetry} className="font-medium underline cursor-pointer">Try again</button>
  </p>
);

/** Students hand in work here; admins and instructors see everyone's work and grade it. */
export const AssignmentPortal: React.FC<AssignmentPortalProps> = (props) => {
  const { userProfile } = useAuth();
  const canGrade = userProfile?.role === 'admin' || userProfile?.role === 'instructor';
  // A course can be opened by id or slug; both must reach the same submission.
  const view = { ...props, courseId: resolveCourseSlug(props.courseId) };
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 overflow-hidden">
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{props.assignmentTitle}</h2>
          <p className={MUTED}>
            {[props.courseTitle, props.dueDate && `Due ${formatDate(props.dueDate)}`, `${props.maxMarks ?? 100} marks`].filter(Boolean).join(', ')}
          </p>
        </div>
        {props.onClose && (
          <button type="button" onClick={props.onClose} aria-label="Close" className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-5 h-5" aria-hidden />
          </button>
        )}
      </header>
      {canGrade ? <GradingView {...view} /> : <StudentView {...view} />}
    </div>
  );
};

const StudentView: React.FC<AssignmentPortalProps> = ({
  assignmentId, assignmentTitle, courseId, courseTitle, dueDate, maxMarks = 100, passingMarks = 70,
  instructions = 'Complete the task described in this lesson, then submit your work here.',
  description, estTime, allowedTypes = DEFAULT_TYPES, maxFileSizeMB = 10, onSubmitted,
}) => {
  const { user, userProfile } = useAuth();
  const uid = user?.uid || userProfile?.uid || '';
  const [submission, setSubmission] = useState<AssignmentSubmission | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [files, setFiles] = useState<SubmittedFile[]>([]);
  const [answer, setAnswer] = useState('');
  const [uploads, setUploads] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const found = await assignmentService.getStudentSubmission(uid, courseId, assignmentId);
      setSubmission(found);
      setFiles(found?.files ?? []);
      setAnswer(found?.comments ?? '');
      setState('ready');
    } catch (err) {
      console.error('[AssignmentPortal] Could not load the submission', err);
      setState('error');
    }
  }, [uid, courseId, assignmentId]);
  useEffect(() => {
    void load();
  }, [load]);

  const addFiles = (list: FileList | null) => {
    for (const file of Array.from(list || [])) {
      const extension = `.${file.name.split('.').pop()?.toLowerCase()}`;
      if (!allowedTypes.includes(extension)) {
        toast.error(`"${file.name}" cannot be used here. Allowed: ${allowedTypes.join(', ')}`);
      } else if (file.size > maxFileSizeMB * 1024 * 1024) {
        toast.error(`"${file.name}" is larger than ${maxFileSizeMB} MB.`);
      } else if (file.name in uploads || files.some((f) => f.name === file.name)) {
        toast.error(`"${file.name}" is already added.`);
      } else {
        setUploads((u) => ({ ...u, [file.name]: 0 }));
        assignmentService
          .uploadFile(uid, { courseId, assignmentId }, file, (percent) => setUploads((u) => ({ ...u, [file.name]: percent })))
          .then((saved) => setFiles((f) => [...f, saved]))
          .catch((err) => {
            console.error('[AssignmentPortal] Upload failed', err);
            toast.error(`"${file.name}" could not be uploaded. Please try again.`);
          })
          .finally(() => setUploads(({ [file.name]: _done, ...rest }) => rest));
      }
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const save = async (submit: boolean) => {
    if (submit && files.length === 0 && answer.trim().length < 10) {
      toast.error('Add a file or write your answer before submitting.');
      return;
    }
    const assignment = { assignmentId, assignmentTitle, courseId, courseTitle, marksMax: maxMarks, passingMarks };
    const student = {
      uid,
      fullName: userProfile?.fullName || userProfile?.name || user?.displayName || 'Student',
      email: user?.email || userProfile?.email || '',
      photoURL: userProfile?.photoURL || user?.photoURL || undefined,
    };
    setSaving(true);
    try {
      setSubmission(
        submit
          ? await assignmentService.submitAssignment(assignment, student, files, answer, dueDate)
          : await assignmentService.saveDraft(assignment, student, files, answer)
      );
      toast.success(submit ? 'Assignment submitted.' : 'Saved.');
      if (submit) {
        recordActivity({ type: 'assignment', ref: `${courseId}_${assignmentId}`, title: assignmentTitle, course: courseTitle, result: 'Submitted' });
        onSubmitted?.();
      }
    } catch (err) {
      console.error('[AssignmentPortal] Save failed', err);
      toast.error(submit ? 'Your assignment was not submitted. Please try again.' : 'Your work could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (state === 'loading') return <p role="status" className={`p-6 ${MUTED}`}>Loading the assignment...</p>;
  if (state === 'error') return <LoadError onRetry={() => void load()} />;

  const uploading = Object.entries(uploads);
  const graded = submission?.status === 'Graded';
  const marks = submission?.marksObtained ?? 0;
  const late = Boolean(dueDate) && new Date() > new Date(dueDate as string);

  return (
    <div className="p-5 space-y-6">
      <div className="max-w-2xl space-y-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
        {description && <p>{description}</p>}
        <p className="whitespace-pre-line">{instructions}</p>
        <p className={MUTED}>You need {passingMarks} marks to pass.{estTime ? ` It takes about ${estTime}.` : ''}</p>
      </div>

      {submission && (
        <p className="flex flex-wrap items-center gap-3 text-sm">
          <SubmissionStatus submission={submission} />
          {submission.submittedAt && <span className={MUTED}>Submitted {formatDate(submission.submittedAt)}</span>}
        </p>
      )}

      {graded && (
        <p className={`text-base font-semibold ${marks >= submission.passingMarks ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
          {marks} of {submission.marksMax} marks, {marks >= submission.passingMarks ? 'passed' : 'not passed'}
        </p>
      )}
      {submission?.feedback && (
        <div className="rounded-lg bg-slate-100 dark:bg-slate-800 px-4 py-3 text-sm">
          <p className="font-medium">Feedback</p>
          <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-300">{submission.feedback}</p>
        </div>
      )}

      {graded ? (
        <div className="space-y-3">
          {answer && <p className="whitespace-pre-line text-sm">{answer}</p>}
          <ul className="space-y-2">{files.map((f) => <FileRow key={f.name} file={f} />)}</ul>
        </div>
      ) : (
        <>
          {late && !submission?.submittedAt && (
            <p className="text-sm text-amber-800 dark:text-amber-300">The due date has passed. You can still submit, and it will be marked as late.</p>
          )}
          <label className={LABEL}>
            Your answer
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={6}
              maxLength={20000}
              placeholder="Write your answer, or a note about your files."
              className={`${INPUT} mt-1.5 font-normal`}
            />
          </label>
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                addFiles(e.dataTransfer.files);
              }}
              className={`w-full rounded-xl border-2 border-dashed px-4 py-7 text-center cursor-pointer ${
                dragging ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'border-slate-300 dark:border-slate-600 hover:border-indigo-400'
              }`}
            >
              <UploadCloud className="mx-auto w-6 h-6 text-slate-500 dark:text-slate-400" aria-hidden />
              <span className="mt-2 block text-sm font-medium">Choose files or drop them here</span>
              <span className={`mt-1 block ${MUTED}`}>Up to {maxFileSizeMB} MB each. {allowedTypes.join(', ')}</span>
            </button>
            <input ref={inputRef} type="file" multiple accept={allowedTypes.join(',')} onChange={(e) => addFiles(e.target.files)} className="hidden" aria-label="Choose files" />
            {uploading.map(([name, percent]) => (
              <div key={name} role="status" className="text-sm">
                <span className="flex justify-between"><span className="truncate">Uploading {name}</span><span className="tabular-nums">{percent}%</span></span>
                <progress value={percent} max={100} aria-label={`Uploading ${name}`} className="mt-1 w-full h-1.5 accent-indigo-600" />
              </div>
            ))}
            <ul className="space-y-2">
              {files.map((f) => <FileRow key={f.name} file={f} onRemove={() => setFiles(files.filter((x) => x !== f))} />)}
            </ul>
          </div>
          <div className="flex flex-wrap justify-end gap-2.5">
            {!submission?.submittedAt && (
              <button type="button" disabled={saving || uploading.length > 0} onClick={() => void save(false)} className={SECONDARY}>Save for later</button>
            )}
            <button type="button" disabled={saving || uploading.length > 0} onClick={() => void save(true)} className={PRIMARY}>
              {saving ? 'Saving...' : submission?.submittedAt ? 'Submit again' : 'Submit assignment'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

const GradingView: React.FC<AssignmentPortalProps> = ({ assignmentId, courseId, initialSubmissionId }) => {
  const [rows, setRows] = useState<AssignmentSubmission[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState(initialSubmissionId || '');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const all = await assignmentService.getSubmissionsForAssignment(assignmentId, courseId);
      setRows(all.filter((r) => r.submittedAt));
    } catch (err) {
      console.error('[AssignmentPortal] Could not load submissions', err);
      setFailed(true);
    }
  }, [assignmentId, courseId]);
  useEffect(() => {
    void load();
  }, [load]);

  if (failed) return <LoadError onRetry={() => void load()} />;
  if (!rows) return <p role="status" className={`p-6 ${MUTED}`}>Loading submissions...</p>;
  if (rows.length === 0) return <p className={`p-6 ${MUTED}`}>No student has submitted this assignment yet.</p>;

  const term = search.trim().toLowerCase();
  const shown = rows.filter((r) => `${r.studentName} ${r.studentEmail}`.toLowerCase().includes(term));
  const selected = rows.find((r) => r.id === selectedId) || rows[0];

  return (
    <div className="grid md:grid-cols-[17rem_1fr]">
      <div className="border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 p-3">
        <label className="relative block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" aria-hidden />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a student" aria-label="Find a student" className={`${INPUT} pl-9`} />
        </label>
        <ul className="mt-2 max-h-56 md:max-h-[34rem] overflow-y-auto space-y-0.5">
          {shown.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                aria-current={r === selected}
                onClick={() => setSelectedId(r.id)}
                className={`w-full rounded-lg px-3 py-2.5 text-left cursor-pointer ${r === selected ? 'bg-indigo-50 dark:bg-indigo-950/60' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
              >
                <span className="block truncate text-sm font-medium">{r.studentName}</span>
                <span className="mt-1 block"><SubmissionStatus submission={r} /></span>
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className={`px-3 py-2 ${MUTED}`}>No student found.</li>}
        </ul>
      </div>
      <GradeForm key={`${selected.id}-${selected.gradedAt || ''}`} submission={selected} onSaved={() => void load()} />
    </div>
  );
};

const GradeForm: React.FC<{ submission: AssignmentSubmission; onSaved: () => void }> = ({ submission, onSaved }) => {
  const { userProfile } = useAuth();
  const max = submission.marksMax || 100;
  const [marks, setMarks] = useState(submission.marksObtained != null ? String(submission.marksObtained) : '');
  const [feedback, setFeedback] = useState(submission.feedback || '');
  const [rubric, setRubric] = useState<Partial<Record<keyof RubricScores, number>>>(() =>
    Object.fromEntries(RUBRIC.filter(({ key }) => submission.rubricScores?.[key]).map(({ key }) => [key, submission.rubricScores![key]!.score]))
  );
  const [saving, setSaving] = useState(false);

  const changeRubric = (key: keyof RubricScores, value: number) => {
    const next = { ...rubric, [key]: value };
    setRubric(next);
    const total = RUBRIC.reduce((sum, r) => sum + (next[r.key] || 0), 0);
    setMarks(String(Math.round((total / (RUBRIC.length * RUBRIC_MAX)) * max)));
  };

  const publish = async (status: 'Graded' | 'Resubmission Required') => {
    const value = Number(marks);
    if (status === 'Graded' && (marks.trim() === '' || !Number.isFinite(value) || value < 0 || value > max)) {
      toast.error(`Enter marks between 0 and ${max}.`);
      return;
    }
    if (status === 'Resubmission Required' && !feedback.trim()) {
      toast.error('Tell the student what to change.');
      return;
    }
    const used = RUBRIC.some(({ key }) => rubric[key] !== undefined);
    setSaving(true);
    try {
      await assignmentService.gradeSubmission(
        submission,
        {
          marks: value,
          feedback: feedback.trim(),
          status,
          rubricScores: used
            ? (Object.fromEntries(RUBRIC.map(({ key }) => [key, { score: rubric[key] || 0, maxScore: RUBRIC_MAX }])) as unknown as RubricScores)
            : undefined,
        },
        userProfile?.fullName || userProfile?.name || 'Instructor'
      );
      toast.success(status === 'Graded' ? 'Marks published.' : 'Sent back to the student.');
      onSaved();
    } catch (err) {
      console.error('[AssignmentPortal] Grade not saved', err);
      toast.error('The grade could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-5 space-y-6 min-w-0">
      <div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">{submission.studentName}</h3>
        <p className={MUTED}>{submission.studentEmail}, submitted {formatDate(submission.submittedAt)}{submission.isLate ? ' (late)' : ''}</p>
      </div>
      <div className="space-y-3">
        <p className={LABEL}>Student's work</p>
        {submission.comments && <p className="whitespace-pre-line break-words rounded-lg bg-slate-100 dark:bg-slate-800 px-4 py-3 text-sm">{submission.comments}</p>}
        <ul className="space-y-2">{submission.files.map((f) => <FileRow key={f.name} file={f} />)}</ul>
        {!submission.comments && submission.files.length === 0 && <p className={MUTED}>Nothing was attached.</p>}
      </div>
      <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-5">
        <label className={`${LABEL} max-w-40`}>
          Marks out of {max}
          <input type="number" min={0} max={max} value={marks} onChange={(e) => setMarks(e.target.value)} className={`${INPUT} mt-1.5`} />
        </label>
        <details>
          <summary className="text-sm font-medium text-indigo-700 dark:text-indigo-300 cursor-pointer">Score each part instead</summary>
          <div className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-3">
            {RUBRIC.map(({ key, label }) => (
              <label key={key} className="block text-sm">
                <span className="flex justify-between"><span>{label}</span><span className="tabular-nums">{rubric[key] ?? 0} of {RUBRIC_MAX}</span></span>
                <input type="range" min={0} max={RUBRIC_MAX} value={rubric[key] ?? 0} onChange={(e) => changeRubric(key, Number(e.target.value))} className="mt-1 w-full accent-indigo-600" />
              </label>
            ))}
          </div>
        </details>
        <label className={LABEL}>
          Feedback
          <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={4} placeholder="What went well, and what to improve." className={`${INPUT} mt-1.5 font-normal`} />
        </label>
        <div className="flex flex-wrap justify-end gap-2.5">
          <button type="button" disabled={saving} onClick={() => void publish('Resubmission Required')} className={SECONDARY}>Ask for changes</button>
          <button type="button" disabled={saving} onClick={() => void publish('Graded')} className={PRIMARY}>{saving ? 'Saving...' : 'Publish marks'}</button>
        </div>
      </div>
    </div>
  );
};
