import React, { useState } from 'react';
import { CheckCircle2, ChevronRight, Lightbulb } from 'lucide-react';
import { CHALLENGES, type Challenge } from '@/quantum/challenges';
import { useLabProgress } from '@/quantum/progress';
import { labCard, labMuted } from './LabUI';

interface ChallengePanelProps {
  challenge: Challenge;
  fidelity: number;
  solved: boolean;
  sameStart: boolean;
  badGate?: string;
  gateCount: number;
  onSelect: (ch: Challenge) => void;
}

export const ChallengePanel: React.FC<ChallengePanelProps> = ({
  challenge,
  fidelity,
  solved,
  sameStart,
  badGate,
  gateCount,
  onSelect,
}) => {
  const progress = useLabProgress();
  const [hintFor, setHintFor] = useState<string | null>(null);
  const next = CHALLENGES[CHALLENGES.indexOf(challenge) + 1];
  const start = challenge.bits.join('');

  return (
    <section aria-label="Challenge" className={`${labCard} p-4 sm:p-5 space-y-4`}>
      <label className="flex items-center gap-2 text-sm font-semibold">
        Challenge
        <select
          value={challenge.id}
          onChange={(e) => onSelect(CHALLENGES.find((c) => c.id === e.target.value) ?? CHALLENGES[0])}
          className="ql-focus h-9 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2"
        >
          {CHALLENGES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
              {progress.challenges.includes(c.id) ? ' ✓' : ''}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-2">
          <h2 className="font-heading text-lg font-bold">{challenge.goal}</h2>
          <p className={`text-sm ${labMuted}`}>
            Start from |{start}⟩ and reach <span className="font-mono font-semibold">{challenge.targetLabel}</span>. Our
            solution uses {challenge.par} gates.
            {challenge.allowed && ` Allowed gates: ${challenge.allowed.join(' and ')}.`}
          </p>
          {hintFor === challenge.id ? (
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">{challenge.hint}</p>
          ) : (
            <button
              type="button"
              onClick={() => setHintFor(challenge.id)}
              className="ql-focus inline-flex h-9 items-center gap-1.5 rounded-lg text-sm font-semibold text-indigo-700 dark:text-cyan-300 cursor-pointer hover:underline"
            >
              <Lightbulb className="w-4 h-4" /> Show a hint
            </button>
          )}
        </div>

        <div className="space-y-2" aria-live="polite">
          <div className="flex justify-between text-sm">
            <span>Match with the target</span>
            <span className="font-mono font-semibold tabular-nums">{(fidelity * 100).toFixed(0)}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                solved ? 'bg-emerald-500' : 'bg-indigo-500 dark:bg-cyan-500'
              }`}
              style={{ width: `${fidelity * 100}%` }}
            />
          </div>
          {solved ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                {gateCount <= challenge.par ? `Solved in ${gateCount} gates` : `Solved. Can you do it in ${challenge.par}?`}
              </span>
              {next && (
                <button type="button" onClick={() => onSelect(next)} className="ql-btn ql-btn-primary ql-focus h-9 px-3 text-sm">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <p className="text-sm text-amber-800 dark:text-amber-300">
              {badGate
                ? `${badGate} is not allowed here.`
                : !sameStart
                  ? `Set the qubits back to |${start}⟩ for this to count.`
                  : ''}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
