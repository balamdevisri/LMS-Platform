import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Atom } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { labSummary } from '@/quantum/learningPath';
import { useLabProgress, useProgressOwner } from '@/quantum/progress';

/** One line on the dashboard home that leads into the lab. */
export const QuantumLabCard: React.FC = () => {
  const { user, loading } = useAuth();
  useProgressOwner(user?.uid, loading);
  const { next, done, total } = labSummary(useLabProgress());
  return (
    <Link
      to="/dashboard?tab=quantum-lab"
      className="flex items-center gap-4 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm transition-colors hover:border-indigo-400 dark:hover:border-indigo-500"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
        <Atom className="w-6 h-6" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-heading font-bold text-slate-900 dark:text-white">Quantum Lab</span>
        <span className="block text-sm text-slate-600 dark:text-zinc-400">
          {done === 0
            ? 'Build quantum circuits and see them run, step by step.'
            : next
              ? `${done} of ${total} done. Next: ${next.title}`
              : 'Everything finished. Keep building your own circuits.'}
        </span>
      </span>
      <ArrowRight className="w-5 h-5 shrink-0 text-slate-500 dark:text-zinc-400" aria-hidden="true" />
    </Link>
  );
};
