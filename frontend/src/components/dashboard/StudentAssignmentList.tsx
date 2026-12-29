import React from 'react';
import { ClipboardList } from 'lucide-react';
import type { AssignmentSubmission } from '@/services/assignmentService';
import { resolveCourseSlug } from '@/services/courseService';
import { SubmissionStatus } from '@/components/courses/SubmissionStatus';

export interface CourseAssignment {
  unit: any;
  courseTitle: string;
  courseId: string | number;
}

/** Every assignment lesson in the given courses. */
export function collectAssignments(courses: any[]): CourseAssignment[] {
  const found: CourseAssignment[] = [];
  for (const course of courses) {
    for (const module of course?.modules || []) {
      const units = [
        ...(module?.lessons || []),
        ...(module?.topics || []).flatMap((t: any) => t?.learningUnits || t?.units || t?.lessons || []),
      ];
      for (const unit of units) {
        if (String(unit?.type || '').toLowerCase() === 'assignment' && !unit.isDraft) {
          found.push({ unit, courseTitle: course.title, courseId: course.slug || course.id });
        }
      }
    }
  }
  return found;
}

interface Props {
  assignments: CourseAssignment[];
  submissions: AssignmentSubmission[];
  onOpen: (assignment: CourseAssignment) => void;
}

const keyOf = (courseId: string | number, id: string | number) => `${resolveCourseSlug(String(courseId))}/${id}`;

export const StudentAssignmentList: React.FC<Props> = ({ assignments, submissions, onOpen }) => {
  const bySubmission = new Map(submissions.map((s) => [keyOf(s.courseId, s.assignmentId), s]));
  const known = new Set(assignments.map((a) => keyOf(a.courseId, a.unit.id)));
  // Work already handed in stays listed even if the course content is not loaded.
  const rows = [
    ...assignments,
    ...submissions
      .filter((s) => !known.has(keyOf(s.courseId, s.assignmentId)))
      .map((s) => ({
        unit: { id: s.assignmentId, title: s.assignmentTitle, assignmentMaxMarks: s.marksMax },
        courseTitle: s.courseTitle || s.courseId,
        courseId: s.courseId,
      })),
  ];

  return (
    <section className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">My assignments</h2>
      {rows.length === 0 ? (
        <div className="py-8 text-center">
          <ClipboardList className="w-7 h-7 mx-auto text-slate-400" aria-hidden />
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            No assignments here yet. You will find them inside your course lessons.
          </p>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((row) => {
            const submission = bySubmission.get(keyOf(row.courseId, row.unit.id));
            return (
              <li key={keyOf(row.courseId, row.unit.id)} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{row.unit.title}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{row.courseTitle}</p>
                </div>
                <div className="flex items-center gap-3">
                  <SubmissionStatus submission={submission} />
                  <button
                    type="button"
                    onClick={() => onOpen(row)}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium cursor-pointer"
                  >
                    {!submission ? 'Start' : submission.status === 'Graded' ? 'View result' : 'Open'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
