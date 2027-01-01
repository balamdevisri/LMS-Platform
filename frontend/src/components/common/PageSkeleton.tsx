import React from 'react';
import { useLocation } from 'react-router-dom';
import { CourseCardSkeleton } from '@/components/courses/CourseCard';
import { IdeSkeleton } from '@/components/practice/IdeSkeleton';

type Shape = 'home' | 'cards' | 'detail' | 'dashboard' | 'table' | 'form' | 'page';

const bar = 'block rounded bg-slate-300/70 dark:bg-slate-800';
const box = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900';
const wrap = 'mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 space-y-8';

const Title: React.FC = () => (
  <div className="space-y-3">
    <span className={`${bar} h-8 w-3/5 max-w-sm`} />
    <span className={`${bar} h-4 w-4/5 max-w-lg`} />
  </div>
);

const Lines: React.FC<{ widths: string[] }> = ({ widths }) => (
  <div className="space-y-3">
    {widths.map((width, i) => <span key={i} className={`${bar} h-4`} style={{ width }} />)}
  </div>
);

const Cards: React.FC<{ count: number }> = ({ count }) => (
  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
    {Array.from({ length: count }, (_, i) => <CourseCardSkeleton key={i} />)}
  </div>
);

const SHAPES: Record<Shape, React.ReactNode> = {
  home: (
    <div className={wrap}>
      <div className="grid items-center gap-10 py-6 lg:grid-cols-2">
        <div className="space-y-5">
          <span className={`${bar} h-12 w-11/12`} />
          <span className={`${bar} h-12 w-2/3`} />
          <Lines widths={['95%', '80%']} />
          <div className="flex gap-3">
            <span className={`${bar} h-12 w-36 rounded-xl`} />
            <span className={`${bar} h-12 w-36 rounded-xl`} />
          </div>
        </div>
        <span className={`${bar} aspect-3/2 w-full rounded-3xl`} />
      </div>
      <Cards count={3} />
    </div>
  ),
  cards: <div className={wrap}><Title /><Cards count={6} /></div>,
  detail: (
    <div className={wrap}>
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Title />
          <span className={`${bar} aspect-video w-full rounded-2xl`} />
          <Lines widths={['100%', '92%', '96%', '60%']} />
        </div>
        <div className={`${box} h-fit space-y-4 p-5`}>
          <Lines widths={['70%', '100%', '85%', '90%']} />
          <span className={`${bar} h-11 w-full rounded-xl`} />
        </div>
      </div>
    </div>
  ),
  dashboard: (
    <div className={wrap}>
      <div className={`${box} space-y-5 p-6 sm:p-8`}>
        <Title />
        <span className={`${bar} h-2 w-full max-w-xl`} />
        <span className={`${bar} h-11 w-40 rounded-xl`} />
      </div>
      <Cards count={3} />
    </div>
  ),
  table: (
    <div className={wrap}>
      <Title />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${box} space-y-3 p-5`}>
            <span className={`${bar} h-3 w-2/3`} />
            <span className={`${bar} h-7 w-1/3`} />
          </div>
        ))}
      </div>
      <div className={`${box} divide-y divide-slate-200 dark:divide-slate-800`}>
        {[62, 48, 70, 55, 66].map((width) => (
          <div key={width} className="flex items-center gap-4 p-4">
            <span className={`${bar} h-9 w-9 shrink-0 rounded-full`} />
            <span className={`${bar} h-4`} style={{ width: `${width}%` }} />
          </div>
        ))}
      </div>
    </div>
  ),
  form: (
    <div className="mx-auto w-full max-w-md px-4 py-12 space-y-6">
      <Title />
      {[0, 1].map((i) => (
        <div key={i} className="space-y-2">
          <span className={`${bar} h-3 w-24`} />
          <span className={`${bar} h-12 w-full rounded-xl`} />
        </div>
      ))}
      <span className={`${bar} h-12 w-full rounded-xl`} />
    </div>
  ),
  page: (
    <div className={wrap}>
      <Title />
      <Lines widths={['100%', '94%', '97%', '58%']} />
      <div className="grid gap-5 sm:grid-cols-2">
        <span className={`${bar} h-36 rounded-2xl`} />
        <span className={`${bar} h-36 rounded-2xl`} />
      </div>
    </div>
  ),
};

/** The shape the page at this address will have. */
function shapeFor(path: string): Shape {
  if (path === '/') return 'home';
  if (path.startsWith('/auth')) return 'form';
  if (/^\/(dashboard\/)?courses?\/[^/]+/.test(path)) return 'detail';
  if (/^\/(dashboard\/)?courses\/?$/.test(path)) return 'cards';
  if (path.startsWith('/admin')) return 'table';
  if (/^\/dashboard\/?$/.test(path)) return 'dashboard';
  return 'page';
}

/** Grey outline of a page, shown in its place while it loads. */
export const PageSkeleton: React.FC<{ shape?: Shape }> = ({ shape }) => {
  const { pathname } = useLocation();
  return (
    <div data-route-loading role="status" aria-label="Loading page" className="kq-skeleton w-full">
      <div className="motion-safe:animate-pulse">{SHAPES[shape ?? shapeFor(pathname)]}</div>
    </div>
  );
};

/** The same, with the frame around the page, for when that is not there yet either. */
export const LayoutSkeleton: React.FC = () => {
  const { pathname } = useLocation();
  if (pathname.startsWith('/dashboard/practice-lab')) return <div data-route-loading><IdeSkeleton /></div>;
  const sidebar = /^\/(dashboard|admin)/.test(pathname) && !/^\/admin\/(course-)?content\//.test(pathname);
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {sidebar && (
        <div className="hidden w-64 shrink-0 space-y-5 border-r border-slate-200 dark:border-slate-800 p-5 lg:block" aria-hidden="true">
          <span className={`${bar} mb-8 h-9 w-36`} />
          {[70, 55, 80, 62, 74, 50].map((width) => <span key={width} className={`${bar} h-4`} style={{ width: `${width}%` }} />)}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6" aria-hidden="true">
          <span className={`${bar} h-8 w-32`} />
          <span className={`${bar} h-9 w-9 rounded-full`} />
        </div>
        <PageSkeleton />
      </div>
    </div>
  );
};
