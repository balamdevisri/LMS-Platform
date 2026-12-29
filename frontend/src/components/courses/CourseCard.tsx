import React from 'react';
import { Link } from 'react-router-dom';
import { Award, Clock, Layers, Star } from 'lucide-react';
import type { ICourse } from '../../../../shared/types/course';
import { getOptimizedImageUrl } from '@/utils/imageOptimizer';
import { Button } from '@/components/ui/Button';
import { formatDuration } from '@/utils/courseTime';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { Card } from '@/components/ui/Card';
import { getCourseVisual, getUploadedCover } from './courseVisuals';

const LEVEL_LABELS: Record<string, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  all_levels: 'All levels',
};

interface CourseCardProps {
  course: ICourse;
  /** Course details page. */
  to: string;
  /** Set for enrolled learners: replaces price and Enroll with Continue. */
  continueTo?: string;
  onEnroll: () => void;
}

const CourseCover: React.FC<{ course: ICourse }> = ({ course }) => {
  const uploaded = getUploadedCover(course);
  if (uploaded) {
    return (
      <img
        src={getOptimizedImageUrl(uploaded, { width: 800 })}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-40 w-full object-cover"
      />
    );
  }
  const { gradient, Icon } = getCourseVisual(course);
  return (
    <div className={`relative h-40 overflow-hidden bg-linear-to-br ${gradient}`}>
      <Icon className="absolute -right-5 -bottom-7 w-40 h-40 text-white/10" strokeWidth={1.25} />
      <span className="absolute left-5 top-1/2 -translate-y-1/2 w-16 h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
        <Icon className="w-8 h-8 text-white" strokeWidth={1.75} />
      </span>
    </div>
  );
};

export const CourseCard: React.FC<CourseCardProps> = ({ course, to, continueTo, onEnroll }) => {
  const modules = course.syllabus?.length ?? 0;
  const hasPrice = typeof course.price === 'number';

  return (
    <Card padded={false} interactive className="relative flex flex-col h-full">
      <div aria-hidden="true">
        <CourseCover course={course} />
      </div>

      <div className="flex flex-col flex-1 gap-3 p-5">
        <div className="flex items-center justify-between gap-3 text-xs font-medium text-slate-600 dark:text-slate-400">
          <span className="truncate">{course.category || 'Course'}</span>
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {LEVEL_LABELS[course.level] ?? 'All levels'}
          </span>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-lg font-bold leading-snug text-slate-900 dark:text-white line-clamp-2">
            {/* The link covers the whole card; the action below sits above it. */}
            <Link to={to} className="after:absolute after:inset-0 after:rounded-2xl">
              {course.title}
            </Link>
          </h3>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
            {course.shortDescription || course.description}
          </p>
        </div>

        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          {course.duration && (
            <li className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> {formatDuration(course.duration)}
            </li>
          )}
          {modules > 0 && (
            <li className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" /> {modules} {modules === 1 ? 'module' : 'modules'}
            </li>
          )}
          <li className="inline-flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5" /> Certificate
          </li>
          {course.rating > 0 && (
            <li className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
              <Star className="w-3.5 h-3.5 fill-current" /> {course.rating.toFixed(1)}
            </li>
          )}
        </ul>

        <div className="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
          {continueTo ? (
            <>
              <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Enrolled</span>
              <Link to={continueTo} className={buttonClasses('primary', 'sm', 'relative z-10')}>
                Continue
              </Link>
            </>
          ) : (
            <>
              <span className="text-xl font-bold text-slate-900 dark:text-white">
                {hasPrice && (course.price === 0 ? 'Free' : `₹${course.price}`)}
              </span>
              <Button
                size="sm"
                className="relative z-10"
                aria-label={`Enroll in ${course.title}`}
                onClick={onEnroll}
              >
                Enroll
              </Button>
            </>
          )}
        </div>
      </div>
    </Card>
  );
};

export const CourseCardSkeleton: React.FC = () => (
  <Card padded={false} aria-hidden="true" className="motion-safe:animate-pulse">
    <div className="h-40 bg-slate-200 dark:bg-slate-800" />
    <div className="p-5 space-y-3">
      <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-5 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
      <div className="h-10 w-full rounded bg-slate-200 dark:bg-slate-800" />
    </div>
  </Card>
);
