import React from 'react';
import { Compass, Sparkles, X, ChevronRight } from 'lucide-react';

export interface TourStep {
  title: string;
  body: string;
  targetHint: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    title: '1. Initialize Your Qubits',
    body: 'Toggle classical bits (0 or 1), pick 1–3 qubits, and click Convert Bits → Qubits to enter the quantum register.',
    targetHint: 'Stage Header / Register Setup',
  },
  {
    title: '2. Apply Gates by Click, Drag, or Keys',
    body: 'Click any gate in the left Gate Dock, drag a gate directly onto a Bloch sphere, or press keys H, X, Y, Z, S, T.',
    targetHint: 'Left Gate Dock',
  },
  {
    title: '3. Inspect Live State & Entanglement',
    body: 'Watch the 3D Bloch arrows rotate, check Born probabilities, and inspect Concurrence & Dirac equations on the right.',
    targetHint: 'Right Telemetry Panel',
  },
  {
    title: '4. Scrub, Replay & Export OpenQASM',
    body: 'Use the bottom Circuit Timeline to step through gates, replay animations, or copy OpenQASM 2.0 code.',
    targetHint: 'Bottom Circuit Timeline',
  },
];

interface GuidedTourProps {
  step: number;
  onNext: () => void;
  onSkip: () => void;
}

export const GuidedTour: React.FC<GuidedTourProps> = ({ step, onNext, onSkip }) => {
  if (step < 0 || step >= TOUR_STEPS.length) return null;
  const current = TOUR_STEPS[step];
  const isLast = step === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-label="Quantum Lab Guided Tour"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 rounded-2xl border border-indigo-300 dark:border-cyan-500/40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md shadow-2xl p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-cyan-500/15 text-indigo-600 dark:text-cyan-300">
            <Compass className="w-4 h-4" />
          </span>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-600 dark:text-cyan-400">
              Quick Tour • {step + 1} / {TOUR_STEPS.length}
            </div>
            <h3 className="font-heading text-sm font-bold text-slate-900 dark:text-white">
              {current.title}
            </h3>
          </div>
        </div>
        <button
          type="button"
          onClick={onSkip}
          aria-label="Skip tour"
          className="ql-focus p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {current.body}
      </p>

      <div className="flex items-center justify-between pt-1">
        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
          <Sparkles className="w-3 h-3 text-amber-500 dark:text-cyan-400" />
          {current.targetHint}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSkip}
            className="ql-focus px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={onNext}
            className="ql-focus px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{isLast ? 'Finish' : 'Next'}</span>
            {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
