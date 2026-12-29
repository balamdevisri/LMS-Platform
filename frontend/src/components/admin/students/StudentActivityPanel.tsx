import React, { useEffect, useState } from 'react';
import { getStudentReport, type StudentReport } from '@/services/studentReportService';
import { activityLabel, formatStudyTime, summariseActivity } from '@/services/studentActivityService';
import { SubmissionStatus } from '@/components/courses/SubmissionStatus';

const day = (iso: string) =>
  iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const time = (iso: string) =>
  iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '';

const Section: React.FC<{ title: string; empty: string; isEmpty: boolean; children: React.ReactNode }> = ({
  title, empty, isEmpty, children,
}) => (
  <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
    <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
    {isEmpty ? <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{empty}</p> : <div className="mt-2">{children}</div>}
  </section>
);

const Row: React.FC<{ title: string; detail?: string; children?: React.ReactNode }> = ({ title, detail, children }) => (
  <li className="py-2.5 flex items-start justify-between gap-3">
    <div className="min-w-0">
      <p className="text-sm text-slate-900 dark:text-slate-100 break-words">{title}</p>
      {detail && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{detail}</p>}
    </div>
    <div className="shrink-0 text-sm text-slate-700 dark:text-slate-300 tabular-nums text-right">{children}</div>
  </li>
);

const LIST = 'divide-y divide-slate-100 dark:divide-slate-800';
const SHOWN = 8;

/** Assignments, quizzes, courses, practice and a day by day log for one student. */
export const StudentActivityPanel: React.FC<{ studentId: string }> = ({ studentId }) => {
  const [report, setReport] = useState<StudentReport | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let active = true;
    setReport(null);
    setShowAll(false);
    void getStudentReport(studentId).then((r) => active && setReport(r));
    return () => {
      active = false;
    };
  }, [studentId]);

  if (!report) return <p role="status" className="py-6 text-sm text-slate-500">Loading activity...</p>;

  const summary = summariseActivity(report.days);
  const handedIn = report.assignments.filter((a) => a.submittedAt);
  const graded = handedIn.filter((a) => a.status === 'Graded');
  const lessons = Math.max(summary.lessonsCompleted, report.courses.reduce((n, c) => n + c.completed, 0));
  const limit = <T,>(items: T[]) => (showAll ? items : items.slice(0, SHOWN));
  const hasMore = [report.assignments, report.quizzes, summary.problems, report.days].some((l) => l.length > SHOWN);

  const stats: [string, string | number, string?][] = [
    ['Assignments submitted', handedIn.length, `${graded.length} graded`],
    ['Quizzes taken', report.quizzes.length],
    ['Lessons completed', lessons],
    ['Study time', formatStudyTime(summary.studySeconds), `on ${summary.activeDays} ${summary.activeDays === 1 ? 'day' : 'days'}`],
    ['Problems attempted', summary.problems.length, `${summary.codeRuns} code runs`],
    ['AI tutor questions', summary.aiChats],
  ];

  return (
    <div className="space-y-4">
      {report.failed.length > 0 && (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          Could not read: {report.failed.join(', ')}. If this keeps happening, check that the latest Firestore rules are deployed.
        </p>
      )}

      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-px overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
        {stats.map(([label, value, note]) => (
          <div key={label} className="bg-white dark:bg-slate-900 p-4">
            <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="mt-1 text-xl font-semibold text-slate-900 dark:text-white tabular-nums">{value}</dd>
            {note && <dd className="text-xs text-slate-500 dark:text-slate-400">{note}</dd>}
          </div>
        ))}
      </dl>

      <Section title="Assignments" empty="No assignments started yet." isEmpty={report.assignments.length === 0}>
        <ul className={LIST}>
          {limit(report.assignments).map((a) => (
            <Row
              key={a.id}
              title={a.assignmentTitle}
              detail={[a.courseTitle || a.courseId, a.submittedAt && `submitted ${day(a.submittedAt)}`, `${a.files.length} ${a.files.length === 1 ? 'file' : 'files'}`].filter(Boolean).join(', ')}
            >
              <SubmissionStatus submission={a} />
            </Row>
          ))}
        </ul>
      </Section>

      <Section title="Courses" empty="Not enrolled in any course yet." isEmpty={report.courses.length === 0}>
        <ul className={LIST}>
          {report.courses.map((c) => (
            <Row
              key={c.key}
              title={c.title}
              detail={[c.total > 0 && `${c.completed} of ${c.total} lessons`, c.lastOpened && `last progress ${day(c.lastOpened)}`].filter(Boolean).join(', ') || 'Not started'}
            >
              {Math.min(100, Math.round(c.percent))}%
            </Row>
          ))}
        </ul>
      </Section>

      <Section title="Quizzes" empty="No quizzes taken yet." isEmpty={report.quizzes.length === 0}>
        <ul className={LIST}>
          {limit(report.quizzes).map((q) => (
            <Row key={q.id} title={q.topic} detail={[q.course, day(q.at)].filter(Boolean).join(', ')}>
              {q.score}/{q.total}
            </Row>
          ))}
        </ul>
      </Section>

      <Section title="Practice problems" empty="No solutions submitted in the practice editor yet." isEmpty={summary.problems.length === 0}>
        <ul className={LIST}>
          {limit(summary.problems).map((p) => (
            <Row key={p.title + p.lastAt} title={p.title} detail={`${p.tries} ${p.tries === 1 ? 'try' : 'tries'}, last on ${day(p.lastAt)}`}>
              {p.result}
            </Row>
          ))}
        </ul>
      </Section>

      <Section title="Activity by day" empty="No activity recorded yet. It appears here as the student uses the platform." isEmpty={report.days.length === 0}>
        <div className="space-y-4">
          {limit(report.days).map((d) => (
            <div key={d.date}>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {day(d.date)}
                <span className="font-normal text-slate-500 dark:text-slate-400">, studied {formatStudyTime(d.studySeconds)}</span>
              </p>
              <ul className={LIST}>
                {d.entries.map((e) => (
                  <Row
                    key={`${e.type}-${e.ref}`}
                    title={`${activityLabel(e.type)}: ${e.title}`}
                    detail={[e.course, e.result, e.count > 1 && `${e.count} times`].filter(Boolean).join(', ')}
                  >
                    {time(e.lastAt)}
                  </Row>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      {hasMore && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          {showAll ? 'Show less' : 'Show everything'}
        </button>
      )}
    </div>
  );
};
