import React from 'react';

interface Tab<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface TabsProps<T extends string> {
  label: string;
  tabs: Tab<T>[];
  active: T;
  onChange: (id: T) => void;
  children?: React.ReactNode;
}

/** One tab style for every panel in the editor. */
export function Tabs<T extends string>({ label, tabs, active, onChange, children }: TabsProps<T>) {
  return (
    <div className="h-11 shrink-0 px-3 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800">
      <div role="tablist" aria-label={label} className="flex h-full gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active === t.id}
            onClick={() => onChange(t.id)}
            className={`h-full px-2.5 text-sm whitespace-nowrap border-b-2 cursor-pointer transition-colors ${
              active === t.id
                ? 'border-indigo-600 dark:border-indigo-400 font-medium text-slate-900 dark:text-white'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.label}
            {t.count ? ` (${t.count})` : ''}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
