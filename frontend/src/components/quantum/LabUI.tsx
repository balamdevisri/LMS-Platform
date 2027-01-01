import React from 'react';

/** Shared building blocks, so every quantum page looks and behaves the same. */

export const labCard =
  'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1124]';

export const labMuted = 'text-slate-600 dark:text-slate-300';

export const LabPage: React.FC<{ children: React.ReactNode; wide?: boolean }> = ({ children, wide }) => (
  <div className={`mx-auto w-full ${wide ? 'max-w-[90rem]' : 'max-w-6xl'} px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 space-y-8`}>
    {children}
  </div>
);

export const LabHeader: React.FC<{
  title: string;
  intro: string;
  children?: React.ReactNode;
}> = ({ title, intro, children }) => (
  <header className="flex flex-wrap items-end justify-between gap-4">
    <div className="max-w-2xl space-y-2">
      <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
        {title}
      </h1>
      <p className={`text-sm sm:text-base leading-relaxed ${labMuted}`}>{intro}</p>
    </div>
    {children}
  </header>
);

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  onChange: (id: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex max-w-full flex-wrap rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-1"
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`ql-focus min-h-8 px-3 rounded-lg text-[13px] font-semibold cursor-pointer transition-colors ${
            value === o.id
              ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-cyan-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Probability bars. `observed` adds measured results beside the prediction. */
export const ProbabilityBars: React.FC<{
  labels: string[];
  probs: number[];
  counts?: Record<string, number>;
  hideEmpty?: boolean;
}> = ({ labels, probs, counts = {}, hideEmpty = false }) => {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const rows = labels
    .map((label, i) => ({ label, p: probs[i] ?? 0, seen: total ? (counts[label] ?? 0) / total : 0 }))
    .filter((r) => !hideEmpty || r.p > 0.0005 || r.seen > 0);
  return (
    <div className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[4.25rem_minmax(0,1fr)_auto] items-center gap-2.5 text-[13px]">
          <span className="font-mono font-semibold">|{r.label}⟩</span>
          <span className="relative h-5 rounded-md bg-slate-100 dark:bg-slate-800">
            <span
              className={`absolute inset-y-0 left-0 rounded-md transition-[width] duration-300 ${
                total ? 'bg-emerald-500' : 'bg-indigo-500 dark:bg-cyan-500'
              }`}
              style={{ width: `${(total ? r.seen : r.p) * 100}%` }}
            />
            {total > 0 && (
              <span
                className="absolute -inset-y-0.5 w-0.5 bg-slate-900 dark:bg-white"
                style={{ left: `calc(${r.p * 100}% - 1px)` }}
              />
            )}
          </span>
          <span className="font-mono tabular-nums text-right min-w-14">
            {((total ? r.seen : r.p) * 100).toFixed(1)}%
          </span>
        </div>
      ))}
      {total > 0 && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Green bar: {total.toLocaleString('en-IN')} measured shots. Vertical line: predicted value.
        </p>
      )}
    </div>
  );
};
