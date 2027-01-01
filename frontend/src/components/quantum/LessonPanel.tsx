import React from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { LESSONS } from '@/quantum/presets';
import type { LessonDef } from '@/quantum/types';
import { useLabProgress } from '@/quantum/progress';
import { labCard, labMuted } from './LabUI';

interface LessonPanelProps {
  lesson: LessonDef;
  /** How many lesson steps have run. */
  done: number;
  /** False once the student has changed the lesson circuit. */
  inSync: boolean;
  onSelect: (lesson: LessonDef) => void;
  onGo: (step: number) => void;
}

const shortTitle = (t: string) => t.split(' (')[0];

export const LessonPanel: React.FC<LessonPanelProps> = ({ lesson, done, inSync, onSelect, onGo }) => {
  const progress = useLabProgress();
  const total = lesson.steps.length;
  const current = done > 0 ? lesson.steps[done - 1] : null;
  const finished = done >= total;

  return (
    <section aria-label="Lesson" className={`${labCard} p-4 sm:p-5 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-w-0 items-center gap-2 text-sm font-semibold">
          Lesson
          <select
            value={lesson.id}
            onChange={(e) => onSelect(LESSONS.find((l) => l.id === e.target.value) ?? LESSONS[0])}
            className="ql-focus h-9 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2"
          >
            {LESSONS.map((l) => (
              <option key={l.id} value={l.id}>
                {shortTitle(l.title)}
                {progress.lessons.includes(l.id) ? ' ✓' : ''}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-1 max-w-56 gap-1" role="img" aria-label={`Step ${done} of ${total}`}>
          {lesson.steps.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full ${
                i < done ? 'bg-indigo-600 dark:bg-cyan-400' : 'bg-slate-200 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>
      </div>

      {inSync ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-h-20 max-w-2xl space-y-1" aria-live="polite">
            <h2 className="font-heading text-lg font-bold">
              {current ? `${done}. ${current.title}` : lesson.title}
            </h2>
            <p className={`text-sm leading-relaxed ${labMuted}`}>{current ? current.explanation : lesson.subtitle}</p>
            {finished && (
              <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> Lesson complete. Now change a gate and see what breaks.
              </p>
            )}
          </div>
          <div className="flex shrink-0 gap-2 text-sm">
            <button
              type="button"
              onClick={() => onGo(done - 1)}
              disabled={done <= 0}
              className="ql-btn ql-btn-surface ql-focus h-10 px-3"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            {finished ? (
              <button type="button" onClick={() => onGo(0)} className="ql-btn ql-btn-primary ql-focus h-10 px-4">
                <RotateCcw className="w-4 h-4" /> Start again
              </button>
            ) : (
              <button type="button" onClick={() => onGo(done + 1)} className="ql-btn ql-btn-primary ql-focus h-10 px-4">
                {done === 0 ? 'Start' : 'Next step'} <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={`text-sm ${labMuted}`}>
            You changed the lesson circuit. Keep experimenting, or restart to follow the steps again.
          </p>
          <button type="button" onClick={() => onSelect(lesson)} className="ql-btn ql-btn-primary ql-focus h-10 px-4 text-sm">
            <RotateCcw className="w-4 h-4" /> Restart lesson
          </button>
        </div>
      )}
    </section>
  );
};
