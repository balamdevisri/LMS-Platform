import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Clock, Flame, PlayCircle, Target } from 'lucide-react';
import type { CourseResume } from '@/utils/courseResume';

interface DashboardHeroProps {
  greeting: string;
  firstName: string;
  loading: boolean;
  /** The course to pick up again, or null when there is nothing in progress. */
  current: { course: any; resume: CourseResume } | null;
  hasCourses: boolean;
  streakDays: number;
  overallProgress: number;
  onAskTutor: () => void;
}

const PRIMARY =
  'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-50 dark:hover:bg-indigo-100 text-indigo-800 dark:text-indigo-800 text-sm font-bold transition-colors';

export const DashboardHero: React.FC<DashboardHeroProps> = ({
  greeting, firstName, loading, current, hasCourses, streakDays, overallProgress, onAskTutor,
}) => {
  const stats = [
    { icon: Flame, color: 'text-orange-300', value: streakDays, label: 'day streak' },
    { icon: Target, color: 'text-emerald-300', value: `${overallProgress}%`, label: 'overall' },
  ];

  return (
    <section className="rounded-3xl bg-linear-to-br from-indigo-700 to-indigo-950 text-white p-6 sm:p-8 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 className="font-heading font-bold text-xl sm:text-2xl tracking-tight text-white">
          {greeting}, {firstName}
        </h1>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-indigo-100">
          {stats.map(({ icon: Icon, color, value, label }) => (
            <li key={label} className="inline-flex items-center gap-1.5">
              <Icon className={`w-4 h-4 ${color}`} />
              <span><strong className="text-white">{value}</strong> {label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 pt-6 border-t border-white/15 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        {loading ? (
          <div className="flex-1 space-y-3 motion-safe:animate-pulse" aria-label="Loading your courses">
            <div className="h-4 w-32 rounded bg-white/15" />
            <div className="h-8 w-3/4 max-w-md rounded bg-white/15" />
            <div className="h-2 w-full max-w-xl rounded-full bg-white/15" />
          </div>
        ) : current ? (
          <div className="flex-1 min-w-0 max-w-2xl space-y-3">
            <p className="text-sm font-semibold text-indigo-200">Continue where you left off</p>
            <h2 className="font-heading font-extrabold text-2xl sm:text-3xl leading-tight tracking-tight text-white">
              {current.course.title}
            </h2>
            <p className="text-sm text-indigo-100">
              Module {current.resume.moduleNumber}: {current.resume.lastTopic}
            </p>
            {current.resume.timeLabel && (
              <p className="inline-flex items-center gap-1.5 text-sm text-indigo-100">
                <Clock className="w-4 h-4" /> {current.resume.timeLabel}
              </p>
            )}
            <div className="flex items-center gap-3">
              <div
                role="progressbar"
                aria-label="Course progress"
                aria-valuenow={current.resume.progress}
                aria-valuemin={0}
                aria-valuemax={100}
                className="flex-1 h-2 rounded-full bg-white/20 overflow-hidden"
              >
                <div className="h-full rounded-full bg-emerald-400" style={{ width: `${current.resume.progress}%` }} />
              </div>
              <span className="text-sm font-bold">{current.resume.progress}%</span>
            </div>
          </div>
        ) : (
          <div className="flex-1 max-w-2xl space-y-2">
            <h2 className="font-heading font-extrabold text-2xl sm:text-3xl leading-tight tracking-tight text-white">
              {hasCourses ? 'You have finished all your courses' : 'Start your first course'}
            </h2>
            <p className="text-sm sm:text-base text-indigo-100">
              {hasCourses
                ? 'Great work. Pick a new one to keep building your skills.'
                : 'Pick a course and your progress will show up here.'}
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 shrink-0">
          {!loading && (current ? (
            <Link to={`/course/${current.course.slug || current.course.id}`} className={PRIMARY}>
              <PlayCircle className="w-5 h-5" /> Continue learning
            </Link>
          ) : (
            <Link to="/dashboard/courses" className={PRIMARY}>
              Explore courses <ArrowRight className="w-4 h-4" />
            </Link>
          ))}
          <button
            type="button"
            onClick={onAskTutor}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-white/30 hover:bg-white/10 text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            <Bot className="w-5 h-5" /> Ask AI tutor
          </button>
        </div>
      </div>
    </section>
  );
};
