import React from 'react';
import { Activity, Terminal } from 'lucide-react';
import { basis, fmt } from '@/quantum/complex';
import type { ReducedQubitState } from '@/quantum/types';

interface StateInspectorPanelProps {
  n: number;
  hasState: boolean;
  stateEq: string;
  equation: string;
  matrix: string[];
  probs: number[];
  reds: ReducedQubitState[];
  conc: number | null;
  measured: string | null;
  shots: Record<string, number>;
  noiseActive?: boolean;
  onMeasure: (times: number) => void;
}

export const StateInspectorPanel: React.FC<StateInspectorPanelProps> = ({
  n,
  hasState,
  stateEq,
  equation,
  matrix,
  probs,
  reds,
  conc,
  measured,
  shots,
  noiseActive = false,
  onMeasure,
}) => {
  const totalShots = Object.values(shots).reduce((a, b) => a + b, 0);
  const norm = probs.reduce((a, b) => a + b, 0);

  return (
    <aside
      aria-label="Quantum State, Probability and Entanglement Telemetry"
      className="ql-panel rounded-2xl border p-4 space-y-4 shadow-sm"
    >
      {/* Live Dirac State */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-xs font-bold uppercase tracking-[0.08em] flex items-center gap-1.5 text-indigo-700 dark:text-cyan-400">
            <Terminal className="w-3.5 h-3.5" />
            <span>State</span>
          </h2>
          {hasState && (
            <span className="text-[11px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              Σ|αᵢ|² = {fmt(norm)} ✓
            </span>
          )}
        </div>
        <div className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 break-words">
          {stateEq}
        </div>
        <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300 break-words">
          {equation}
        </div>
        {matrix.length > 0 && (
          <div className="font-mono text-[10px] text-indigo-600 dark:text-violet-300 space-y-0.5 pt-0.5">
            {matrix.map((r, i) => (
              <div key={i}>{r}</div>
            ))}
          </div>
        )}
      </div>

      {/* Born Probabilities & Measurement */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2.5">
        <h3 className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-slate-800 dark:text-slate-100">
          Probability
        </h3>

        {hasState ? (
          <>
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {probs.map((p, i) => (
                <div key={i} className="space-y-0.5">
                  <div className="flex justify-between text-[11px] font-mono tabular-nums">
                    <span className="font-semibold">|{basis(i, n)}⟩</span>
                    <span>{(p * 100).toFixed(1)}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-amber-500 dark:from-cyan-400 dark:to-violet-500 transition-all duration-300"
                      style={{ width: `${p * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onMeasure(1)}
                className="ql-focus py-1.5 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 text-[11px] font-bold cursor-pointer"
              >
                Measure
              </button>
              <button
                type="button"
                onClick={() => onMeasure(100)}
                className="ql-focus py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-semibold cursor-pointer"
              >
                100 Shots
              </button>
              <button
                type="button"
                onClick={() => onMeasure(1000)}
                className="ql-focus py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-mono font-semibold cursor-pointer"
              >
                1k Shots
              </button>
            </div>

            {measured && (
              <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Collapsed: <span className="font-mono">|{measured}⟩</span>
              </div>
            )}

            {totalShots > 0 && (
              <div className="p-2 rounded-lg bg-slate-50/90 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 font-mono text-[11px] space-y-0.5 tabular-nums">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-sans font-bold">
                  Histogram ({totalShots} shots)
                </div>
                {Object.entries(shots)
                  .sort()
                  .map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <span>|{k}⟩</span>
                      <span>
                        {v} ({((v / totalShots) * 100).toFixed(1)}%)
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Convert bits to qubits to inspect probabilities and sample measurements.
          </p>
        )}
      </div>

      {/* Entanglement / Noise Mixedness */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2">
        <h3 className="font-heading text-xs font-bold uppercase tracking-[0.08em] flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
          <Activity className="w-3.5 h-3.5 text-amber-500 dark:text-violet-400" />
          <span>{noiseActive ? 'Mixedness (Noise Active)' : 'Entanglement'}</span>
        </h3>

        {hasState ? (
          <div className="space-y-1.5 text-[11px] font-mono tabular-nums">
            {noiseActive && (
              <div className="p-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-500/30 text-amber-800 dark:text-amber-200 font-sans text-[11px]">
                Noise reduces purity via classical mixing — not quantum entanglement.
              </div>
            )}
            {!noiseActive && conc !== null && (
              <div className="p-2 rounded-lg bg-indigo-50/80 dark:bg-violet-950/40 border border-indigo-200/70 dark:border-violet-500/30 text-indigo-800 dark:text-violet-200">
                Concurrence C = <strong>{fmt(conc)}</strong>{' '}
                {conc > 0.99 ? '(Maximally Entangled)' : conc < 0.01 ? '(Separable)' : '(Partial)'}
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              {reds.map((r, i) => (
                <div
                  key={i}
                  className="p-1.5 rounded-lg bg-slate-50/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800"
                >
                  <div className="font-bold text-slate-700 dark:text-slate-200">q{i}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    S={fmt(r.entropy, 2)} • Tr={fmt(r.purity, 2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Entanglement metrics appear once qubits are initialized.
          </p>
        )}
      </div>
    </aside>
  );
};
