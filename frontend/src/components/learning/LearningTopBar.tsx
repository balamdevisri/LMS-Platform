import React, { useEffect, useState } from 'react';
import { ArrowLeft, Clock, PanelLeft, User } from 'lucide-react';
import { ThemeToggle } from '../common/ThemeToggle';
import { courseTimeService } from '@/services/courseTimeService';
import { formatMinutes, parseDurationMinutes } from '@/utils/courseTime';

interface LearningTopBarProps {
  courseTitle: string;
  onToggleSidebar: () => void;
  isSidebarOpen: boolean;
  onBackToCourseDetails: () => void;
  completedCount: number;
  totalCount: number;
  userId: string;
  courseId: string;
  /** The time the course is planned for, e.g. "24 Hours". */
  courseDuration?: string;
  userAvatar?: string;
  userName?: string;
}

/** Course name, progress and time in one bar, so the lesson gets the rest of the screen. */
export const LearningTopBar: React.FC<LearningTopBarProps> = ({
  courseTitle, onToggleSidebar, isSidebarOpen, onBackToCourseDetails, completedCount, totalCount,
  userId, courseId, courseDuration, userAvatar, userName = 'Student',
}) => {
  const [minutesSpent, setMinutesSpent] = useState(0);
  const plannedMinutes = parseDurationMinutes(courseDuration);
  const percent = totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0;

  useEffect(() => {
    // Whole minutes only, so the per-second ticks do not re-render the bar.
    const read = () => setMinutesSpent(Math.floor(courseTimeService.getCourseActiveSeconds(userId, courseId) / 60));
    read();
    window.addEventListener('shaivika_time_updated', read);
    return () => window.removeEventListener('shaivika_time_updated', read);
  }, [userId, courseId]);

  const button =
    'inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white';

  return (
    <header className="relative z-20 shrink-0 bg-white text-slate-900 dark:bg-slate-950 dark:text-white">
      <div className="flex h-14 items-center gap-1 px-2 sm:gap-2 sm:px-4">
        <button type="button" onClick={onBackToCourseDetails} className={button} aria-label="Back to course overview" title="Back to course overview">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button type="button" onClick={onToggleSidebar} className={button} aria-label="Course outline" aria-expanded={isSidebarOpen} title={isSidebarOpen ? 'Hide outline' : 'Show outline'}>
          <PanelLeft className="h-5 w-5" />
        </button>
        <p className="min-w-0 flex-1 truncate px-1 text-sm font-semibold sm:text-base">{courseTitle}</p>

        <span
          className="hidden shrink-0 items-center gap-1.5 px-2 text-sm tabular-nums text-slate-600 md:inline-flex dark:text-slate-300"
          title="Time you have spent in this course on this device"
        >
          <Clock className="h-4 w-4" />
          {formatMinutes(minutesSpent)}
          {plannedMinutes > 0 && ` of ${formatMinutes(plannedMinutes)}`}
        </span>
        <span className="shrink-0 px-2 text-sm tabular-nums text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-white">{percent}%</span>
          <span className="hidden sm:inline"> · {completedCount} of {totalCount} lessons</span>
        </span>
        <ThemeToggle />
        {userAvatar ? (
          <img loading="lazy" decoding="async" src={userAvatar} alt={userName} className="hidden h-8 w-8 shrink-0 rounded-full object-cover sm:block" />
        ) : (
          <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 sm:flex dark:bg-slate-800 dark:text-slate-300">
            <User className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className="h-[3px] bg-slate-200 dark:bg-slate-800" role="progressbar" aria-label="Course progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-indigo-600 transition-[width] duration-500 ease-out dark:bg-indigo-500" style={{ width: `${percent}%` }} />
      </div>
    </header>
  );
};
