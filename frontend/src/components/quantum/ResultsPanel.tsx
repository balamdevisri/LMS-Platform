import React from 'react';
import { RotateCcw } from 'lucide-react';
import { basis, fmt } from '@/quantum/complex';
import { labCard, labMuted, ProbabilityBars } from './LabUI';

interface ResultsPanelProps {
  n: number;
  stateText: string;
  probs: number[];
  counts: Record<string, number>;
  measured: string | null;
  conc: number | null;
  /** Lowest single-qubit purity. */
  purity: number;
  noiseOn: boolean;
  onMeasure: (shots: number) => void;
  onClear: () => void;
}

function entanglementText(n: number, conc: number | null, purity: number, noiseOn: boolean) {
  if (noiseOn) return 'Noise mixes the qubits, so the arrows get shorter. That is lost information, not entanglement.';
  if (n === 1) return 'One qubit cannot be entangled. Add a second qubit to try it.';
  const strength = conc !== null ? ` Concurrence is ${fmt(conc, 2)} on a scale from 0 to 1.` : '';
  if (purity > 0.999) return 'Not entangled: each qubit has its own state.';
  if (purity < 0.501) return `Fully entangled: at least one qubit has no state of its own, so its arrow shrinks to zero.${strength}`;
  return `Partly entangled: the shorter an arrow, the more that qubit shares with the others.${strength}`;
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  n,
  stateText,
  probs,
  counts,
  measured,
  conc,
  purity,
  noiseOn,
  onMeasure,
  onClear,
}) => {
  const labels = probs.map((_, i) => basis(i, n));
  const hasCounts = Object.keys(counts).length > 0;

  return (
    <aside aria-label="Results" className={`${labCard} p-4 sm:p-5 space-y-5`}>
      <section className="space-y-3">
        <h2 className="text-sm font-bold">{hasCounts ? 'Measured results' : 'Chance of each result'}</h2>
        <div className="max-h-72 overflow-y-auto pr-1">
          <ProbabilityBars labels={labels} probs={probs} counts={counts} hideEmpty={n > 2} />
        </div>
        <div className="flex flex-wrap gap-2 text-[13px]">
          <button type="button" onClick={() => onMeasure(1)} className="ql-btn ql-btn-primary ql-focus h-10 px-4">
            Measure once
          </button>
          <button type="button" onClick={() => onMeasure(1000)} className="ql-btn ql-btn-surface ql-focus h-10 px-3">
            Run 1,000 shots
          </button>
          {(hasCounts || measured) && (
            <button
              type="button"
              onClick={onClear}
              className="ql-btn ql-btn-surface ql-focus h-10 px-3"
              title="Clear results and show the state before measuring"
            >
              <RotateCcw className="w-4 h-4" /> Clear
            </button>
          )}
        </div>
        {measured && (
          <p role="status" className="text-sm text-emerald-800 dark:text-emerald-300">
            You measured <span className="font-mono font-bold">|{measured}⟩</span>. The state collapsed to it, as the
            spheres now show.
          </p>
        )}
      </section>

      <section className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-4">
        <h2 className="text-sm font-bold">{noiseOn ? 'State without noise' : 'State'}</h2>
        <p className="max-h-32 overflow-y-auto break-words font-mono text-[13px] leading-relaxed">{stateText}</p>
      </section>

      <section className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-4">
        <h2 className="text-sm font-bold">{noiseOn ? 'Effect of noise' : 'Entanglement'}</h2>
        <p className={`text-[13px] leading-relaxed ${labMuted}`}>{entanglementText(n, conc, purity, noiseOn)}</p>
      </section>
    </aside>
  );
};
