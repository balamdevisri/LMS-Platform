import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Cpu } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { BlochCanvas2D } from '@/components/quantum/BlochCanvas2D';
import { gateColor } from '@/components/quantum/gateStyles';
import { ChallengeList, labRow, LessonList, PathList } from '@/components/quantum/LabLinks';
import { LabPage, labCard, labMuted } from '@/components/quantum/LabUI';
import { useTheme } from '@/contexts/ThemeContext';
import { makeStep } from '@/quantum/circuitModel';
import { formatDirac, reducedDensity, replaySteps } from '@/quantum/engine';
import { STUDIO_PATH } from '@/quantum/learningPath';
import { PRESETS } from '@/quantum/presets';
import { encodeCircuitParam } from '@/quantum/share';
import type { Step } from '@/quantum/types';

/** One live qubit that visitors can play with before reading anything. */
const LiveQubit: React.FC = () => {
  const isDark = useTheme().resolvedTheme === 'dark';
  const [steps, setSteps] = useState<Step[]>([makeStep('H', [0])]);
  const state = replaySteps([0], steps);
  const red = reducedDensity(state, 0, 1);
  return (
    <div className={`${labCard} p-5 space-y-3`}>
      <div className="flex justify-center">
        <BlochCanvas2D vec={red.vec} isDark={isDark} autoRotate={false} size={290} label="Live qubit" sub={formatDirac(state, 1)} />
      </div>
      <div className="grid grid-cols-5 gap-2">
        {['H', 'X', 'Z', 'S', 'T'].map((g) => (
          <button
            key={g}
            type="button"
            aria-label={`Apply ${g}`}
            onClick={() => setSteps((s) => [...s.slice(-60), makeStep(g, [0])])}
            style={{ background: gateColor(g) }}
            className="ql-focus h-11 rounded-lg font-bold text-white cursor-pointer transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            {g}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className={labMuted}>
          Chance of measuring 1: <strong className="tabular-nums">{(red.r11 * 100).toFixed(0)}%</strong>
        </span>
        <button type="button" onClick={() => setSteps([])} className="ql-focus h-9 rounded-lg px-2 font-semibold text-indigo-700 dark:text-cyan-300 cursor-pointer hover:underline">
          Reset to |0⟩
        </button>
      </div>
    </div>
  );
};

export function QuantumLabHub() {
  return (
    <LabPage>
      <SEOHead
        title="KaizenQ Quantum & Electronics Lab | Engineering Simulation Suite"
        description="Interactive Quantum Technology and Electronics Engineering labs inside KaizenQ LMS — Bloch spheres, circuit studio, lessons, challenges, digital logic, and analysis."
      />

      <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-5">
          <h1 className="font-heading text-3xl sm:text-5xl font-extrabold leading-[1.08] tracking-tight">
            Learn quantum computing by running it
          </h1>
          <p className={`max-w-xl text-base leading-relaxed ${labMuted}`}>
            Press a gate and watch the qubit turn. Then build circuits, follow real algorithms step by step, and test
            yourself with challenges. Everything runs in your browser, with nothing to install.
          </p>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link to="/quantum-lab/quantum/fundamentals" className="ql-btn ql-btn-primary ql-focus h-11 px-5">
              Start with the basics <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to={STUDIO_PATH} className="ql-btn ql-btn-surface ql-focus h-11 px-5">
              Open Circuit Studio
            </Link>
          </div>
        </div>
        <LiveQubit />
      </section>

      <section className="space-y-4">
        <h2 className="font-heading text-xl font-bold">A path for beginners</h2>
        <PathList />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className={`${labCard} p-5`}>
          <h2 className="font-heading text-lg font-bold">Example circuits</h2>
          <div className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
            {PRESETS.map((p) => (
              <Link key={p.id} to={`${STUDIO_PATH}?c=${encodeCircuitParam(p.bs, p.seq)}`} className={labRow}>
                <span className="font-semibold">{p.label}</span>
                <span className="text-slate-500 dark:text-slate-400">{p.bs.length} qubit{p.bs.length > 1 && 's'}</span>
              </Link>
            ))}
          </div>
        </div>
        <LessonList />
        <ChallengeList />
      </section>

      <Link
        to="/quantum-lab/electronics"
        className={`${labCard} ql-focus flex flex-wrap items-center gap-4 p-5 transition-colors hover:border-amber-500`}
      >
        <Cpu className="w-7 h-7 text-amber-600 dark:text-amber-400" />
        <span className="min-w-0 flex-1 space-y-1">
          <span className="block font-heading text-lg font-bold">Electronics Lab</span>
          <span className={`block text-sm ${labMuted}`}>Draw a schematic, simulate it, and work with digital logic and PCB layouts.</span>
        </span>
        <ArrowRight className="w-5 h-5" />
      </Link>
    </LabPage>
  );
}

export default QuantumLabHub;
