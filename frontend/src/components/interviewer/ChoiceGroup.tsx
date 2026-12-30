import React from 'react';

interface ChoiceGroupProps<T extends string> {
  legend: string;
  name: string;
  value: T;
  options: { value: T; label: string; detail?: string }[];
  onChange: (value: T) => void;
  className?: string;
}

/** One choice from a few, shown as buttons. Real radio inputs, so arrow keys work. */
export function ChoiceGroup<T extends string>({ legend, name, value, options, onChange, className = 'flex flex-wrap gap-2' }: ChoiceGroupProps<T>) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold text-slate-900 dark:text-white">{legend}</legend>
      <div className={className}>
        {options.map((o) => (
          <label key={o.value} className={`flex min-h-11 cursor-pointer touch-manipulation flex-col justify-center rounded-xl border px-2.5 py-2 text-sm sm:px-3.5 font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo-600 ${value === o.value
            ? 'border-indigo-600 bg-indigo-600 text-white'
            : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
            {o.detail && <span className={`text-xs font-medium ${value === o.value ? 'text-indigo-100' : 'text-slate-600 dark:text-slate-400'}`}>{o.detail}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
