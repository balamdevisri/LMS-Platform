import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { CHALLENGES } from '@/quantum/challenges';
import { LEARNING_PATH, STUDIO_PATH } from '@/quantum/learningPath';
import { LESSONS } from '@/quantum/presets';
import { useLabProgress } from '@/quantum/progress';
import { labCard, labMuted } from './LabUI';

export const labRow =
  'ql-focus flex items-center justify-between gap-3 rounded-lg py-3 text-sm hover:text-indigo-700 dark:hover:text-cyan-300';

const Done: React.FC<{ label: string }> = ({ label }) => (
  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-label={label} />
);

export const PathList: React.FC = () => {
  const { topics } = useLabProgress();
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {LEARNING_PATH.map((item, i) => (
        <li key={item.id}>
          <Link
            to={item.to}
            className={`${labCard} ql-focus group flex h-full gap-4 p-5 transition-colors hover:border-indigo-500 dark:hover:border-cyan-400`}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-50 dark:bg-slate-800 text-sm font-bold text-indigo-700 dark:text-cyan-300">
              {topics.includes(item.id) ? <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" aria-label="Visited" /> : i + 1}
            </span>
            <span className="space-y-1">
              <span className="block font-heading font-bold">{item.title}</span>
              <span className={`block text-sm leading-relaxed ${labMuted}`}>{item.text}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
};

export const LessonList: React.FC = () => {
  const { lessons } = useLabProgress();
  return (
    <div className={`${labCard} p-5`}>
      <h2 className="font-heading text-lg font-bold">Lessons</h2>
      <div className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
        {LESSONS.map((l) => (
          <Link key={l.id} to={`${STUDIO_PATH}?lesson=${l.id}`} className={labRow}>
            <span className="font-semibold">{l.title.split(' (')[0]}</span>
            {lessons.includes(l.id)
              ? <Done label="Completed" />
              : <span className="text-slate-500 dark:text-slate-400">{l.steps.length} steps</span>}
          </Link>
        ))}
      </div>
    </div>
  );
};

export const ChallengeList: React.FC = () => {
  const { challenges } = useLabProgress();
  return (
    <div className={`${labCard} p-5`}>
      <h2 className="font-heading text-lg font-bold">Challenges</h2>
      <div className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
        {CHALLENGES.map((c) => (
          <Link key={c.id} to={`${STUDIO_PATH}?challenge=${c.id}`} className={labRow}>
            <span className="font-semibold">{c.title}</span>
            {challenges.includes(c.id) ? <Done label="Solved" /> : <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />}
          </Link>
        ))}
      </div>
    </div>
  );
};
