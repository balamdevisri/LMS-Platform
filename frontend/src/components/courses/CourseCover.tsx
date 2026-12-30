import React, { useState } from 'react';
import { getCourseCover, getCourseLabel, getCourseVisual, type CourseLike } from './courseVisuals';

/**
 * Branded course thumbnail: the course's own picture (or KaizenQ drawing) with
 * its subject icon and short title, placed the same way on every course.
 * `compact` shows only the picture, for small thumbs with the title beside them.
 */
export const CourseCover: React.FC<{
  course: CourseLike;
  className?: string;
  compact?: boolean;
}> = ({ course, className = 'aspect-video w-full', compact = false }) => {
  const cover = getCourseCover(course);
  const [failed, setFailed] = useState<string | null>(null);
  const { gradient, Icon } = getCourseVisual(course);
  const showPicture = cover && failed !== cover;
  return (
    <span className={`relative block overflow-hidden bg-linear-to-br ${gradient} ${className}`}>
      {showPicture ? (
        <img
          src={cover}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(cover)}
          className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
        />
      ) : (
        <>
          <span aria-hidden="true" className="absolute -right-10 -top-14 h-44 w-44 rounded-full bg-white/10" />
          <span aria-hidden="true" className="absolute -bottom-16 -left-8 h-40 w-40 rounded-full bg-black/15" />
          <Icon aria-hidden="true" className="absolute inset-0 m-auto h-1/2 w-1/2 text-white/25" strokeWidth={1.25} />
        </>
      )}
      {/* Readability band behind the title, same on photos and drawings. */}
      {!compact && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-slate-950/90 via-slate-950/50 to-transparent"
        />
      )}
      {!compact && (
        <span className="absolute inset-x-0 bottom-0 flex items-center gap-2.5 p-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-700 shadow-md dark:text-indigo-300">
            <Icon aria-hidden="true" className="h-[22px] w-[22px]" strokeWidth={2} />
          </span>
          <span className="min-w-0 text-base font-bold leading-tight text-white line-clamp-2">{getCourseLabel(course)}</span>
        </span>
      )}
    </span>
  );
};
