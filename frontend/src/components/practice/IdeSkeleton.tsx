import React from 'react';

const bar = 'rounded bg-slate-200 dark:bg-slate-800';
const LINES = [38, 62, 54, 24, 0, 46, 70, 58, 33, 0, 51, 42];

/** Placeholder lines while the code editor itself loads. */
export const EditorSkeleton: React.FC = () => (
  <div role="status" aria-label="Loading the editor" className="h-full w-full bg-white dark:bg-[#0d1426] px-5 py-4 space-y-3 animate-pulse motion-reduce:animate-none">
    {LINES.map((width, i) => (
      <div key={i} className="flex h-3 items-center gap-5">
        <span className={`${bar} h-2 w-3 opacity-60`} />
        {width > 0 && <span className={`${bar} h-2.5`} style={{ width: `${width}%`, marginLeft: i % 5 ? 20 : 0 }} />}
      </div>
    ))}
  </div>
);

/** Same layout as the real workspace, so nothing jumps when it opens. */
export const IdeSkeleton: React.FC = () => (
  <div role="status" aria-label="Opening the code workspace" className="h-[100dvh] w-full flex flex-col overflow-hidden bg-white dark:bg-slate-900">
    <div className="h-12 shrink-0 flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-3">
      <span className={`${bar} h-7 w-7`} />
      <span className={`${bar} h-4 w-40`} />
      <span className={`${bar} ml-auto h-8 w-24`} />
    </div>
    <div className="flex-1 min-h-0 flex">
      <div className="hidden md:block w-16 shrink-0 border-r border-slate-200 dark:border-slate-800" />
      <div className="hidden md:block w-72 shrink-0 border-r border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <span className={`${bar} block h-5 w-44`} />
        <span className={`${bar} block h-3 w-full`} />
        <span className={`${bar} block h-3 w-5/6`} />
        <span className={`${bar} block h-24 w-full`} />
      </div>
      <div className="flex-1 min-w-0"><EditorSkeleton /></div>
    </div>
  </div>
);
