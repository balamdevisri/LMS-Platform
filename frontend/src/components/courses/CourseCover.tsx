import React, { useState } from 'react';
import { getCourseCover, getCourseVisual, type CourseLike } from './courseVisuals';

/** Course picture; when there is none, or it does not load, a drawn cover takes its place. */
export const CourseCover: React.FC<{ course: CourseLike; className?: string }> = ({
  course,
  className = 'h-44 w-full',
}) => {
  const cover = getCourseCover(course);
  const [failed, setFailed] = useState<string | null>(null);
  const { gradient, Icon } = getCourseVisual(course);
  return (
    <span className={`relative block overflow-hidden bg-linear-to-br ${gradient} ${className}`}>
      {cover && failed !== cover ? (
        <img
          src={cover}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(cover)}
          className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
        />
      ) : (
        <Icon className="absolute inset-0 m-auto h-1/2 w-1/2 text-white/90" strokeWidth={1.5} />
      )}
    </span>
  );
};
