import React from 'react';
import type { AssignmentSubmission } from '@/services/assignmentService';

const STYLES: Record<string, string> = {
  Graded: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  Submitted: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  'Resubmission Required': 'bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
};

const LABELS: Record<string, string> = {
  'Draft Saved': 'Draft',
  Submitted: 'Submitted',
  'Resubmission Required': 'Needs changes',
};

/** Where an assignment stands, with the marks once it has been graded. */
export const SubmissionStatus: React.FC<{ submission?: AssignmentSubmission | null }> = ({ submission }) => {
  const status = submission?.status || '';
  const text =
    status === 'Graded'
      ? `${submission?.marksObtained ?? 0}/${submission?.marksMax ?? 100} marks`
      : LABELS[status] || 'Not started';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
        STYLES[status] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
      }`}
    >
      {text}
      {submission?.isLate ? ' (late)' : ''}
    </span>
  );
};
