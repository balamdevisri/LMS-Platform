import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Lift on hover. Use only when the card itself leads somewhere. */
  interactive?: boolean;
  /** Set false when the content needs to reach the card edge, e.g. a cover. */
  padded?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  interactive = false,
  padded = true,
  ...props
}) => (
  <div
    className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm ${
      padded ? 'p-6' : 'overflow-hidden'
    } ${
      interactive
        ? 'transition duration-200 hover:border-indigo-300 dark:hover:border-indigo-700 hover:shadow-lg motion-safe:hover:-translate-y-1'
        : ''
    } ${className}`}
    {...props}
  >
    {children}
  </div>
);
