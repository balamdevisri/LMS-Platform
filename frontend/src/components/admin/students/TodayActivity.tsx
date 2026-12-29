import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  formatStudyTime, getActivityForDate, localDate, type ActivityDay, type ActivityType,
} from '@/services/studentActivityService';

const count = (d: ActivityDay, type: ActivityType) =>
  d.entries.reduce((n, e) => (e.type === type ? n + e.count : n), 0);

/** Who studied on a given day and what they did, for the admin home and tracking pages. */
export const TodayActivity: React.FC = () => {
  const [date, setDate] = useState(() => localDate());
  const [days, setDays] = useState<ActivityDay[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!date) return;
    let active = true;
    setDays(null);
    setError(false);
    getActivityForDate(date)
      .then((rows) => active && setDays(rows))
      .catch((err) => {
        console.warn('[TodayActivity] Could not read activity', err);
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [date]);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Student activity</h2>
        <label className="text-sm text-slate-600 dark:text-slate-300 flex items-center gap-2">
          Day
          <input
            type="date"
            value={date}
            max={localDate()}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
          />
        </label>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-amber-800 dark:text-amber-300">
          Activity could not be read. Check that the latest Firestore rules are deployed.
        </p>
      ) : !days ? (
        <p role="status" className="mt-3 text-sm text-slate-500">Loading activity...</p>
      ) : days.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No student activity recorded on this day.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm text-left">
            <thead className="text-xs text-slate-500 dark:text-slate-400">
              <tr>
                {['Student', 'Study time', 'Lessons done', 'Assignments', 'Quizzes', 'Code runs', 'Solutions', 'AI tutor'].map((h) => (
                  <th key={h} className="py-2 pr-4 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {days.map((d) => (
                <tr key={d.userId} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-2.5 pr-4">
                    <Link to={`/admin/users/${d.userId}`} className="font-medium text-indigo-700 dark:text-indigo-300 hover:underline">
                      {d.name || d.email || 'Student'}
                    </Link>
                  </td>
                  <td className="pr-4 whitespace-nowrap">{formatStudyTime(d.studySeconds)}</td>
                  <td className="pr-4">{count(d, 'lesson_completed')}</td>
                  <td className="pr-4">{count(d, 'assignment')}</td>
                  <td className="pr-4">{count(d, 'quiz')}</td>
                  <td className="pr-4">{count(d, 'code_run')}</td>
                  <td className="pr-4">{count(d, 'code_submit')}</td>
                  <td className="pr-4">{count(d, 'ai_chat')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
