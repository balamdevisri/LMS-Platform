import React, { lazy, Suspense, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Atom,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pause,
  Play,
} from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { SEOHead } from '@/components/seo/SEOHead';
import type { StageView } from '@/components/quantum/QuantumStage3D';
import { fmt } from '@/quantum/complex';
import {
  applyStep,
  concurrence,
  formatDirac,
  initialState,
  reducedDensity,
  replaySteps,
} from '@/quantum/engine';
import { PRESETS } from '@/quantum/presets';
import { decodeCircuitParam, encodeCircuitParam } from '@/quantum/share';
import type { C, Step } from '@/quantum/types';
import '@/quantum/tokens.css';

const QuantumStage3D = lazy(() => import('@/components/quantum/QuantumStage3D'));

export function QuantumLab3DView() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const initialCircuit = useMemo(() => {
    const param = searchParams.get('c');
    const decoded = param ? decodeCircuitParam(param) : null;
    if (decoded) return decoded;
    return { bits: PRESETS[0].bs, steps: PRESETS[0].seq };
  }, [searchParams]);

  const initialView = (searchParams.get('v') as StageView) || 'bloch';

  const [bits, setBits] = useState<number[]>(initialCircuit.bits);
  const [steps, setSteps] = useState<Step[]>(initialCircuit.steps);
  const [cursor, setCursor] = useState<number>(initialCircuit.steps.length);
  const [state, setState] = useState<C[]>(() =>
    replaySteps(initialCircuit.bits, initialCircuit.steps)
  );
  const [stageView, setStageView] = useState<StageView>(
    initialView === 'towers' || initialView === 'circuit' ? initialView : 'bloch'
  );
  const [selected, setSelected] = useState(0);
  const [autoRotate, setAutoRotate] = useState(() =>
    typeof window !== 'undefined'
      ? !(window.matchMedia('(max-width: 768px)').matches || window.matchMedia('(pointer: coarse)').matches)
      : true
  );
  const [replaying, setReplaying] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [trailResetKey, setTrailResetKey] = useState(0);

  const n = bits.length;
  const reds = useMemo(() => bits.map((_, i) => reducedDensity(state, i, n)), [state, bits, n]);
  const conc = concurrence(state, n);
  const stateEq = formatDirac(state, n);

  const scrubTo = (nextCursor: number) => {
    const clamped = Math.max(0, Math.min(steps.length, nextCursor));
    setCursor(clamped);
    setState(replaySteps(bits, steps, clamped));
  };

  const replay = async () => {
    if (replaying || !steps.length) return;
    setReplaying(true);
    let st = initialState(bits);
    setState(st);
    setCursor(0);
    for (let i = 0; i < steps.length; i++) {
      await new Promise((r) => setTimeout(r, 700));
      st = applyStep(st, steps[i], n);
      setState(st);
      setCursor(i + 1);
    }
    setReplaying(false);
  };

  const loadPreset = (id: string) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setTrailResetKey((k) => k + 1);
    setBits(p.bs);
    setSteps(p.seq);
    setCursor(p.seq.length);
    setState(replaySteps(p.bs, p.seq));
    setSelected(0);
  };

  const handleBackToLab = () => {
    const encoded = encodeCircuitParam(bits, steps);
    navigate(`/quantum-lab?c=${encodeURIComponent(encoded)}`);
  };

  return (
    <div className="ql-root ql-stage-bg relative w-full min-h-screen font-sans antialiased p-3 sm:p-5 flex flex-col gap-3 overflow-x-hidden">
      <SEOHead
        title="KaizenQ 3D Quantum Stage | Full-Viewport Bloch & Circuit View"
        description="Dedicated full-screen 3D WebGL Quantum stage for interactive Bloch spheres, probability towers, and circuit replay."
      />

      {/* Top Navigation & Stage Controls */}
      <header className="pb-3 border-b border-slate-200/60 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleBackToLab}
            className="ql-btn ql-btn-surface ql-focus px-3 py-1.5 text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Lab</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-indigo-50 dark:bg-cyan-500/15 text-indigo-600 dark:text-cyan-300 border border-indigo-200/70 dark:border-cyan-500/30">
              <Atom className="w-4 h-4" />
            </span>
            <div>
              <h1 className="font-heading text-sm sm:text-base font-extrabold tracking-tight">
                3D Quantum Stage
              </h1>
              <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                {n} Qubits • {steps.length} Gates
              </p>
            </div>
          </div>
        </div>

        {/* Presets & View Switcher */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => loadPreset(p.id)}
                className="ql-btn ql-btn-surface ql-focus px-2.5 py-1 text-[11px]"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="3D Stage View"
            className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/80 p-0.5 text-[11px] font-semibold"
          >
            {(
              [
                { id: 'bloch', label: 'Bloch' },
                { id: 'towers', label: 'Towers' },
                { id: 'circuit', label: '3D Circuit' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setStageView(v.id)}
                className={`ql-focus px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                  stageView === v.id
                    ? 'bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-bold'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setResetSignal((s) => s + 1)}
            className="ql-btn ql-btn-surface ql-focus px-2.5 py-1.5 text-[11px]"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="ql-btn ql-btn-surface ql-focus px-2.5 py-1.5 text-[11px]"
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{autoRotate ? 'Pause' : 'Spin'}</span>
          </button>
        </div>
      </header>

      {/* Full-Viewport 3D Stage */}
      <main className="flex-1 w-full">
        <Suspense
          fallback={
            <div className="h-[calc(100vh-210px)] min-h-[460px] flex items-center justify-center text-xs font-mono text-slate-500 dark:text-slate-400">
              Loading Full-Screen 3D Quantum Stage…
            </div>
          }
        >
          <QuantumStage3D
            state={state}
            reds={reds}
            conc={conc}
            steps={steps}
            cursor={cursor}
            replaying={replaying}
            stageView={stageView}
            isDark={isDark}
            selected={selected}
            autoRotate={autoRotate}
            animating={false}
            resetSignal={resetSignal}
            trailResetKey={trailResetKey}
            collapseSignal={0}
            fullHeight
            onSelect={setSelected}
          />
        </Suspense>
      </main>

      {/* Bottom Live Dirac Telemetry & Timeline Bar */}
      <footer className="pt-3 border-t border-slate-200/60 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-3">
        <div className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 truncate max-w-xl">
          {stateEq}
          {conc !== null && (
            <span className="ml-3 text-indigo-600 dark:text-cyan-300">
              C = {fmt(conc)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrubTo(cursor - 1)}
            disabled={cursor <= 0 || replaying}
            aria-label="Step backward"
            className="ql-btn ql-btn-surface ql-focus p-1.5"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={replay}
            disabled={!steps.length || replaying}
            className="ql-btn ql-btn-primary ql-focus px-3 py-1.5 text-xs"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{replaying ? 'Replaying…' : 'Replay 3D'}</span>
          </button>
          <button
            type="button"
            onClick={() => scrubTo(cursor + 1)}
            disabled={cursor >= steps.length || replaying}
            aria-label="Step forward"
            className="ql-btn ql-btn-surface ql-focus p-1.5"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {cursor}/{steps.length}
          </span>
        </div>
      </footer>
    </div>
  );
}

export default QuantumLab3DView;
