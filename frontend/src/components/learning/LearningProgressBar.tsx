import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { courseTimeService } from '@/services/courseTimeService';
import { formatMinutes, parseDurationMinutes } from '@/utils/courseTime';

interface LearningProgressBarProps {
  completedCount: number;
  totalCount: number;
  isNightMode?: boolean;
  userId: string;
  courseId: string;
  /** The time the course is planned for, e.g. "24 Hours". */
  courseDuration?: string;
}

/**
 * LearningProgressBar — clean progress row.
 * "X% complete" + thin animated bar + time spent of planned time + lesson count
 */
export const LearningProgressBar: React.FC<LearningProgressBarProps> = ({
  completedCount,
  totalCount,
  isNightMode = false,
  userId,
  courseId,
  courseDuration,
}) => {
  const [minutesSpent, setMinutesSpent] = useState(0);
  const plannedMinutes = parseDurationMinutes(courseDuration);

  useEffect(() => {
    // Whole minutes only, so the per-second ticks do not re-render the row.
    const read = () =>
      setMinutesSpent(Math.floor(courseTimeService.getCourseActiveSeconds(userId, courseId) / 60));
    read();
    window.addEventListener('shaivika_time_updated', read);
    return () => window.removeEventListener('shaivika_time_updated', read);
  }, [userId, courseId]);

  const percent = totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0;

  return (
    <div
      className={`w-full px-4 sm:px-6 py-2.5 flex items-center gap-4 border-b transition-colors shrink-0
        ${isNightMode
          ? 'bg-slate-950 border-slate-800/60'
          : 'bg-white border-slate-100'
        }`}
    >
      {/* Percentage label */}
      <span className={`text-xs font-semibold tabular-nums shrink-0 min-w-[4.5rem]
        ${isNightMode ? 'text-slate-300' : 'text-slate-600'}`}>
        {percent}% complete
      </span>

      {/* Progress bar */}
      <div className={`flex-1 h-1.5 rounded-full overflow-hidden
        ${isNightMode ? 'bg-slate-800' : 'bg-slate-200/80'}`}>
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out
            ${isNightMode
              ? 'bg-gradient-to-r from-sky-500 to-blue-500'
              : 'bg-gradient-to-r from-sky-500 to-blue-600'
            }`}
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Time spent */}
      <span
        className={`text-xs tabular-nums shrink-0 inline-flex items-center gap-1.5 font-medium
        ${isNightMode ? 'text-slate-300' : 'text-slate-600'}`}
        title="Time you have spent in this course on this device"
      >
        <Clock className="w-3.5 h-3.5" />
        {formatMinutes(minutesSpent)}{plannedMinutes > 0 && ` of ${formatMinutes(plannedMinutes)}`}
      </span>

      {/* Completed count */}
      <span className={`text-xs tabular-nums shrink-0 hidden md:inline
        ${isNightMode ? 'text-slate-400' : 'text-slate-500'}`}>
        {completedCount} of {totalCount} lessons completed
      </span>
    </div>
  );
};
