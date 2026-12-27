import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, CheckCircle2, Search } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { CATEGORY_LABELS, COMPONENT_LIBRARY } from '@/electronics/library';
import type { ComponentCategory } from '@/electronics/types';

export const ComponentLibraryPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ComponentCategory | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMPONENT_LIBRARY.filter((c) => {
      if (category !== 'all' && c.category !== category) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.type.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <SEOHead
        title="Electronic Component Library | KaizenQ Electronics Lab"
        description="Browse passive, active, source, digital logic, instrument, and microcontroller components."
      />
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
            <Boxes className="w-6 h-6 text-amber-500 dark:text-cyan-400" />
            Electronic Component Library
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {COMPONENT_LIBRARY.length} categorized schematic components with pin geometry and solver support status.
          </p>
        </div>
        <Link to="/quantum-lab/electronics/circuit-designer" className="ql-btn ql-btn-primary ql-focus px-4 py-2 text-xs">
          Open Circuit Designer <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search resistors, op-amps, gates…"
            className="ql-focus w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`ql-btn ql-focus px-2.5 py-1.5 text-xs ${category === 'all' ? 'ql-btn-primary' : 'ql-btn-surface'}`}
          >
            All
          </button>
          {(Object.keys(CATEGORY_LABELS) as ComponentCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`ql-btn ql-focus px-2.5 py-1.5 text-xs ${category === cat ? 'ql-btn-primary' : 'ql-btn-surface'}`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((comp) => (
          <div
            key={comp.type}
            className="p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/40 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-heading text-sm font-bold text-slate-900 dark:text-white">
                {comp.name}
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 dark:bg-cyan-500/15 text-indigo-700 dark:text-cyan-300">
                {comp.prefix}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">{comp.description}</p>
            <div className="pt-2 border-t border-slate-200/50 dark:border-slate-800/60 flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-500">
                {comp.pins.length} pins • {comp.defaultValue} {comp.unit}
              </span>
              {comp.simSupported ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-3 h-3" /> MNA Ready
                </span>
              ) : (
                <span className="text-amber-600 dark:text-amber-400">Schematic</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ComponentLibraryPage;
