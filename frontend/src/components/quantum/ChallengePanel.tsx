import React from 'react';
import { Award, CheckCircle2, Target } from 'lucide-react';
import { initialState, replaySteps } from '@/quantum/engine';
import { stateFidelity } from '@/quantum/share';
import type { C, Step } from '@/quantum/types';

export interface ParChallenge {
  id: string;
  title: string;
  targetLabel: string;
  par: number;
  pts: number;
  bits: number[];
  targetSteps: Step[];
  hint: string;
}

export const PAR_CHALLENGES: ParChallenge[] = [
  {
    id: 'par-minus',
    title: 'Reach |−⟩ State',
    targetLabel: '(|0⟩ − |1⟩)/√2',
    par: 2,
    pts: 20,
    bits: [0],
    targetSteps: [
      { label: 'H q0', gate: 'H', q: 0 },
      { label: 'Z q0', gate: 'Z', q: 0 },
    ],
    hint: 'Start with |0⟩, apply H then Z (or X then H).',
  },
  {
    id: 'par-plus-i',
    title: 'Reach |+i⟩ State',
    targetLabel: '(|0⟩ + i|1⟩)/√2',
    par: 2,
    pts: 25,
    bits: [0],
    targetSteps: [
      { label: 'H q0', gate: 'H', q: 0 },
      { label: 'S q0', gate: 'S', q: 0 },
    ],
    hint: 'Apply H then S to rotate onto the +Y axis.',
  },
  {
    id: 'par-bell',
    title: 'Bell Pair |Φ+⟩',
    targetLabel: '(|00⟩ + |11⟩)/√2',
    par: 2,
    pts: 35,
    bits: [0, 0],
    targetSteps: [
      { label: 'H q0', gate: 'H', q: 0 },
      { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
    ],
    hint: 'Superpose q0 with H, then entangle q0 → q1 with CNOT.',
  },
];

interface ChallengePanelProps {
  activeId: string;
  state: C[] | null;
  gateCount: number;
  solvedIds: Record<string, boolean>;
  onSelectChallenge: (ch: ParChallenge) => void;
}

export const ChallengePanel: React.FC<ChallengePanelProps> = ({
  activeId,
  state,
  gateCount,
  solvedIds,
  onSelectChallenge,
}) => {
  const active = PAR_CHALLENGES.find((c) => c.id === activeId) || PAR_CHALLENGES[0];
  const targetState = replaySteps(active.bits, active.targetSteps);
  const currentState = state ?? initialState(active.bits);
  const fidelity = currentState.length === targetState.length ? stateFidelity(currentState, targetState) : 0;
  const isSolved = Boolean(solvedIds[active.id]);

  return (
    <section
      aria-label="Quantum Target Challenge"
      className="ql-panel rounded-2xl border p-4 space-y-3 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-amber-500 dark:text-cyan-400" />
          <h2 className="font-heading text-xs font-bold uppercase tracking-[0.08em]">
            Target-State Challenge
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PAR_CHALLENGES.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => onSelectChallenge(ch)}
              className={`ql-focus px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                active.id === ch.id
                  ? 'bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-bold'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {solvedIds[ch.id] && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
              <span>{ch.title}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-heading font-bold flex flex-wrap items-center gap-2">
            <span>Target: <code className="font-mono text-amber-600 dark:text-amber-300">{active.targetLabel}</code></span>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
              Par: {active.par} gates • +{active.pts} XP
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{active.hint}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0 font-mono text-xs tabular-nums">
          <div>
            <div className="text-[10px] text-slate-400 uppercase">Gates</div>
            <div className="font-bold">{gateCount} / {active.par}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase">Fidelity</div>
            <div className={`font-bold ${fidelity > 0.99 ? 'text-emerald-500' : 'text-indigo-600 dark:text-cyan-400'}`}>
              {(fidelity * 100).toFixed(1)}%
            </div>
          </div>
          {isSolved && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-sans text-[11px] font-bold">
              <Award className="w-3.5 h-3.5" />
              Solved!
            </span>
          )}
        </div>
      </div>
    </section>
  );
};
