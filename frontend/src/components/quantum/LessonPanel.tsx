import React from 'react';
import { BookOpen, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { LESSONS } from '@/quantum/presets';
import type { LessonDef } from '@/quantum/types';

interface LessonPanelProps {
  activeLessonId: string;
  lessonStepIndex: number;
  onSelectLesson: (lesson: LessonDef) => void;
  onNextStep: () => void;
  onPrevStep: () => void;
  onRestartLesson: () => void;
}

export const LessonPanel: React.FC<LessonPanelProps> = ({
  activeLessonId,
  lessonStepIndex,
  onSelectLesson,
  onNextStep,
  onPrevStep,
  onRestartLesson,
}) => {
  const lesson = LESSONS.find((l) => l.id === activeLessonId) || LESSONS[0];
  const total = lesson.steps.length;
  const current = lessonStepIndex > 0 ? lesson.steps[lessonStepIndex - 1] : null;
  const next = lessonStepIndex < total ? lesson.steps[lessonStepIndex] : null;

  return (
    <section
      aria-label="Interactive Quantum Lessons"
      className="ql-panel rounded-2xl border p-4 space-y-3 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-indigo-600 dark:text-cyan-400" />
          <h2 className="font-heading text-xs font-bold uppercase tracking-[0.08em]">
            Step-by-Step Quantum Lessons
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {LESSONS.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => onSelectLesson(l)}
              className={`ql-focus px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                lesson.id === l.id
                  ? 'bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-bold'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {l.title.split(' (')[0]}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-heading font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>{lesson.title}</span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-cyan-500/15 text-indigo-700 dark:text-cyan-300">
              Step {lessonStepIndex}/{total}
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {current
              ? `${current.title}: ${current.explanation}`
              : `${lesson.subtitle} Click Next Step to apply the first gate.`}
          </p>
          {next && (
            <p className="text-[11px] font-mono text-indigo-600 dark:text-cyan-400">
              Up next: {next.title} ({next.step?.label})
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onRestartLesson}
            aria-label="Restart lesson"
            className="ql-focus p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onPrevStep}
            disabled={lessonStepIndex <= 0}
            className="ql-focus px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            onClick={onNextStep}
            disabled={lessonStepIndex >= total}
            className="ql-focus px-3 py-1.5 rounded-lg bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <span>{lessonStepIndex >= total ? 'Done' : 'Next Step'}</span>
            {lessonStepIndex < total && <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </section>
  );
};
