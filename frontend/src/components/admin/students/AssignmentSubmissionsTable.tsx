import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { assignmentService, type AssignmentSubmission } from '@/services/assignmentService';
import { SubmissionStatus } from '@/components/courses/SubmissionStatus';

const AssignmentPortal = lazy(() =>
  import('@/components/courses/AssignmentPortal').then((m) => ({ default: m.AssignmentPortal }))
);

/** Latest assignment work from all students, with grading one click away. */
export const AssignmentSubmissionsTable: React.FC = () => {
  const [rows, setRows] = useState<AssignmentSubmission[] | null>(null);
  const [error, setError] = useState(false);
  const [waitingOnly, setWaitingOnly] = useState(false);
  const [open, setOpen] = useState<AssignmentSubmission | null>(null);

  const load = useCallback(() => {
    setError(false);
    assignmentService
      .getRecentSubmissions()
      .then((all) => setRows(all.filter((r) => r.submittedAt)))
      .catch((err) => {
        console.warn('[AssignmentSubmissionsTable] Could not read submissions', err);
        setError(true);
      });
  }, []);
  useEffect(load, [load]);

  const waiting = (rows || []).filter((r) => r.status === 'Submitted');
  const shown = waitingOnly ? waiting : rows || [];

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h2 className="font-extrabold text-slate-900 dark:text-white">Assignment submissions</h2>
        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={waitingOnly} onChange={(e) => setWaitingOnly(e.target.checked)} className="w-4 h-4 accent-indigo-600" />
          Waiting for grading ({waiting.length})
        </label>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-amber-800 dark:text-amber-300">
          Submissions could not be read. Check that the latest Firestore rules are deployed.
        </p>
      ) : !rows ? (
        <p role="status" className="text-sm text-slate-500">Loading submissions...</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {waitingOnly ? 'Nothing is waiting for grading.' : 'No assignments submitted yet.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm text-left">
            <thead className="text-xs text-slate-500 dark:text-slate-400">
              <tr>
                {['Student', 'Assignment', 'Submitted', 'Status', ''].map((h) => (
                  <th key={h} className="py-2 pr-4 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-2.5 pr-4">
                    <Link to={`/admin/users/${r.studentId}`} className="font-medium text-indigo-700 dark:text-indigo-300 hover:underline">
                      {r.studentName || r.studentEmail}
                    </Link>
                  </td>
                  <td className="pr-4">
                    {r.assignmentTitle}
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{r.courseTitle || r.courseId}</span>
                  </td>
                  <td className="pr-4 whitespace-nowrap">
                    {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}
                  </td>
                  <td className="pr-4"><SubmissionStatus submission={r} /></td>
                  <td className="text-right">
                    <button type="button" onClick={() => setOpen(r)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                      {r.status === 'Submitted' ? 'Grade' : 'View'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open && (
        <div role="dialog" aria-modal="true" aria-label={open.assignmentTitle} className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="rounded-2xl w-full max-w-6xl max-h-[92vh] overflow-y-auto">
            <Suspense fallback={<p className="p-6 text-sm text-slate-500">Loading...</p>}>
              <AssignmentPortal
                assignmentId={open.assignmentId}
                assignmentTitle={open.assignmentTitle}
                courseId={open.courseId}
                courseTitle={open.courseTitle}
                maxMarks={open.marksMax}
                passingMarks={open.passingMarks}
                initialSubmissionId={open.id}
                onClose={() => {
                  setOpen(null);
                  load();
                }}
              />
            </Suspense>
          </div>
        </div>
      )}
    </section>
  );
};
