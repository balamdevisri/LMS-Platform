import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Atom,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Compass,
  Copy,
  Download,
  Eye,
  HelpCircle,
  Info,
  Layers,
  Maximize2,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  Waves,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/contexts/ThemeContext';
import { SEOHead } from '@/components/seo/SEOHead';
import type { StageView } from '@/components/quantum/QuantumStage3D';
import { BlochCanvas2D } from '@/components/quantum/BlochCanvas2D';
import { ChallengePanel, PAR_CHALLENGES } from '@/components/quantum/ChallengePanel';
import type { ParChallenge } from '@/components/quantum/ChallengePanel';
import { GateDock } from '@/components/quantum/GateDock';
import { GuidedTour } from '@/components/quantum/GuidedTour';
import { LessonPanel } from '@/components/quantum/LessonPanel';
import { StateInspectorPanel } from '@/components/quantum/StateInspectorPanel';
import { basis, fmt, fmtC, mag, phaseDeg } from '@/quantum/complex';
import {
  applyStep,
  collapseToBasis,
  concurrence,
  formatDirac,
  initialState,
  MAX_QUBITS,
  probabilities as calcProbabilities,
  reducedDensity,
  replaySteps,
  sampleShots,
  toOpenQasm,
} from '@/quantum/engine';
import { GATES, rotGate } from '@/quantum/gates';
import {
  applyNoiseChannel,
  densityFromStateVector,
  probabilitiesFromDensity,
  reducedFromDensity,
} from '@/quantum/noise';
import { evaluateMissions, LESSONS, MISSIONS, PRESETS } from '@/quantum/presets';
import { decodeCircuitParam, encodeCircuitParam, stateFidelity } from '@/quantum/share';
import type { C, LessonDef, NoiseConfig, NoiseKind, Step } from '@/quantum/types';
import '@/quantum/tokens.css';

type LabMode = 'learn' | 'free' | 'challenge';

const TOUR_STORAGE_KEY = 'kq_quantum_tour_done';

const QuantumStage3D = lazy(() => import('@/components/quantum/QuantumStage3D'));

function detectWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const cv = document.createElement('canvas');
    return Boolean(cv.getContext('webgl2') || cv.getContext('webgl'));
  } catch {
    return false;
  }
}

export function QuantumLab() {
  const navigate = useNavigate();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const [mode, setMode] = useState<LabMode>('free');
  const [bits, setBits] = useState<number[]>([0, 0]);
  const [state, setState] = useState<C[] | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [redoStack, setRedoStack] = useState<Step[]>([]);
  const [cursor, setCursor] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState(0);
  const [control, setControl] = useState(0);
  const [control2, setControl2] = useState(1);
  const [target, setTarget] = useState(1);
  const [activeLessonId, setActiveLessonId] = useState<string>(LESSONS[0].id);
  const [lessonStepIndex, setLessonStepIndex] = useState(0);
  const [activeChallengeId, setActiveChallengeId] = useState<string>(PAR_CHALLENGES[0].id);
  const [solvedChallenges, setSolvedChallenges] = useState<Record<string, boolean>>({});
  const [noise, setNoise] = useState<NoiseConfig>({
    enabled: false,
    kind: 'depolarizing',
    probability: 0.15,
  });
  const [angle, setAngle] = useState(90);
  const [autoRotate, setAutoRotate] = useState(() =>
    typeof window !== 'undefined'
      ? !(window.matchMedia('(max-width: 768px)').matches || window.matchMedia('(pointer: coarse)').matches)
      : true
  );
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [liteMode, setLiteMode] = useState<boolean>(() => !detectWebGL());
  const [resetViewSignal, setResetViewSignal] = useState(0);
  const [trailResetKey, setTrailResetKey] = useState(0);
  const [collapseSignal, setCollapseSignal] = useState(0);
  const [stageView, setStageView] = useState<StageView>('bloch');
  const [animating, setAnimating] = useState(false);
  const animRafRef = useRef<number>(0);
  const [copiedQasm, setCopiedQasm] = useState(false);
  const [activeInspectorTab, setActiveInspectorTab] = useState<
    'state' | 'density' | 'challenges' | 'log'
  >('state');
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [outputOpen, setOutputOpen] = useState(false);
  const [mobileSheetTab, setMobileSheetTab] = useState<'gates' | 'telemetry' | 'inspector'>(
    'gates'
  );
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [tourStep, setTourStep] = useState<number>(() => {
    try {
      return localStorage.getItem(TOUR_STORAGE_KEY) === '1' ? -1 : 0;
    } catch {
      return -1;
    }
  });
  const [log, setLog] = useState<string[]>([
    'Step 1: Configure classical bits (0 or 1), then click Convert Bits → Qubits.',
  ]);
  const [equation, setEquation] = useState('Classical register: b ∈ {0, 1}ⁿ');
  const [matrix, setMatrix] = useState<string[]>([]);
  const [measured, setMeasured] = useState<string | null>(null);
  const [shots, setShots] = useState<Record<string, number>>({});
  const [xp, setXp] = useState(0);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [replaying, setReplaying] = useState(false);

  const n = bits.length;

  // Apply density-matrix noise channels when Noise Mode is active
  const noisyDensity = useMemo(() => {
    if (!state || !noise.enabled) return null;
    let rho = densityFromStateVector(state);
    for (let q = 0; q < n; q++) {
      rho = applyNoiseChannel(rho, q, n, noise);
    }
    return rho;
  }, [state, noise, n]);

  const probs = useMemo(() => {
    if (!state) return [];
    return noisyDensity ? probabilitiesFromDensity(noisyDensity) : calcProbabilities(state);
  }, [state, noisyDensity]);

  const reds = useMemo(() => {
    if (!state) return [];
    return bits.map((_, i) =>
      noisyDensity ? reducedFromDensity(noisyDensity, i, n) : reducedDensity(state, i, n)
    );
  }, [state, noisyDensity, bits, n]);

  const conc = state && !noise.enabled ? concurrence(state, n) : null;
  const stateEq = formatDirac(state, n);
  const completedCount = MISSIONS.filter((m) => done[m.id]).length;

  const say = useCallback((s: string) => setLog((l) => [s, ...l].slice(0, 12)), []);

  // Load shared circuit from URL (?c=...) on initial mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const param = new URLSearchParams(window.location.search).get('c');
    if (!param) return;
    const decoded = decodeCircuitParam(param);
    if (!decoded) return;
    setBits(decoded.bits);
    setSelected(0);
    setControl(0);
    setTarget(decoded.bits.length > 1 ? 1 : 0);
    const st = replaySteps(decoded.bits, decoded.steps);
    setState(st);
    setSteps(decoded.steps);
    setCursor(decoded.steps.length);
    setEquation(`Loaded shared circuit (${decoded.bits.length} qubits, ${decoded.steps.length} gates)`);
    say('Loaded circuit from shared URL.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkChallenges = useCallback(
    (st: C[], nn: number) => {
      const unlocked = evaluateMissions(st, nn);
      for (const id of unlocked) {
        if (!done[id]) {
          const m = MISSIONS.find((item) => item.id === id);
          if (m) {
            setDone((d) => ({ ...d, [id]: true }));
            setXp((x) => x + m.pts);
          }
        }
      }

      // Check active Target-State Challenge
      const ch = PAR_CHALLENGES.find((c) => c.id === activeChallengeId);
      if (ch && nn === ch.bits.length && !solvedChallenges[ch.id]) {
        const targetSt = replaySteps(ch.bits, ch.targetSteps);
        if (stateFidelity(st, targetSt) > 0.99) {
          setSolvedChallenges((prev) => ({ ...prev, [ch.id]: true }));
          setXp((x) => x + ch.pts);
        }
      }
    },
    [activeChallengeId, done, say, solvedChallenges]
  );

  const finishTour = () => {
    setTourStep(-1);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {}
  };

  const convert = (bs = bits) => {
    cancelAnimationFrame(animRafRef.current);
    setAnimating(false);
    setTrailResetKey((k) => k + 1);
    const st = initialState(bs);
    setState(st);
    setSteps([]);
    setCursor(0);
    setMeasured(null);
    setShots({});
    setSelected(0);
    setControl(0);
    setTarget(bs.length > 1 ? 1 : 0);
    setEquation(
      `|${bs.join('')}⟩ → state vector initialized with ${2 ** bs.length} amplitudes (2^${bs.length})`
    );
    setMatrix([]);
    say(`Converted bits ${bs.join('')} → quantum register |${bs.join('')}⟩.`);
  };

  const animateStep = useCallback(
    (baseState: C[], step: Step, eq: string, mat: C[][] | null, msg: string) => {
      cancelAnimationFrame(animRafRef.current);
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const finalState = applyStep(baseState, step, n, 1);
      setSteps((prev) => {
        const next = [...prev.slice(0, cursor), step];
        setCursor(next.length);
        return next;
      });
      setMeasured(null);
      setEquation(eq);
      setMatrix(mat ? mat.map((r) => '[ ' + r.map(fmtC).join('   ') + ' ]') : []);
      say(msg);
      checkChallenges(finalState, n);

      if (reducedMotion) {
        setState(finalState);
        setAnimating(false);
        return;
      }

      setAnimating(true);
      const durationMs = Math.round(420 / speed);
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const rawT = Math.min(1, elapsed / durationMs);
        // Smooth ease-in-out
        const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        setState(applyStep(baseState, step, n, t));
        if (rawT < 1) {
          animRafRef.current = requestAnimationFrame(tick);
        } else {
          setState(finalState);
          setAnimating(false);
        }
      };

      animRafRef.current = requestAnimationFrame(tick);
    },
    [checkChallenges, cursor, n, say, speed]
  );

  useEffect(() => () => cancelAnimationFrame(animRafRef.current), []);

  const gate = useCallback(
    (g: string, targetQubit = selected) => {
      if (!state) return;
      const d = GATES[g];
      if (!d) return;
      const step: Step = { label: `${g} q${targetQubit}`, gate: g, q: targetQubit };
      const baseState = cursor < steps.length ? replaySteps(bits, steps, cursor) : state;
      animateStep(
        baseState,
        step,
        `${d.eq}  on q${targetQubit}`,
        d.m,
        `${g} gate on q${targetQubit}: ${d.desc}`
      );
    },
    [animateStep, bits, cursor, selected, state, steps]
  );

  const rot = (axis: string) => {
    if (!state) return;
    const d = rotGate(axis, angle);
    const step: Step = { label: `${axis}(${angle}°) q${selected}`, gate: axis, q: selected, deg: angle };
    const baseState = cursor < steps.length ? replaySteps(bits, steps, cursor) : state;
    animateStep(
      baseState,
      step,
      `${d.eq}  on q${selected}`,
      d.m,
      `${axis}(${angle}°) on q${selected}: ${d.desc}`
    );
  };

  const two = (kind: string) => {
    if (!state) return;
    if (control === target) {
      toast.warning('Control and target must be different qubits.');
      say('Control and target must be different qubits.');
      return;
    }
    const eqs: Record<string, string> = {
      CNOT: `CNOT q${control}→q${target}: |10⟩↔|11⟩ (flips target when control = 1)`,
      CZ: `CZ q${control},q${target}: |11⟩ → −|11⟩ (phase entanglement)`,
      CU1: `CU1(${angle}°) q${control},q${target}: |11⟩ → e^{i·${angle}°}|11⟩`,
      SWAP: `SWAP q${control}↔q${target}: swaps qubit states`,
    };
    const step: Step = {
      label: kind === 'CU1' ? `CU1(${angle}°) q${control}→q${target}` : `${kind} q${control}→q${target}`,
      gate: kind,
      a: control,
      b: target,
      ...(kind === 'CU1' ? { deg: angle } : {}),
    };
    const baseState = cursor < steps.length ? replaySteps(bits, steps, cursor) : state;
    animateStep(
      baseState,
      step,
      eqs[kind],
      null,
      `${kind} applied between q${control} and q${target}.`
    );
  };

  const three = (kind: string) => {
    if (!state) return;
    if (control === control2 || control === target || control2 === target) {
      toast.warning('Toffoli (CCX) requires 3 distinct qubits.');
      say('Toffoli (CCX) requires 3 distinct qubits.');
      return;
    }
    const step: Step = {
      label: `${kind} q${control},q${control2}→q${target}`,
      gate: kind,
      a: control,
      b: control2,
      c: target,
    };
    const baseState = cursor < steps.length ? replaySteps(bits, steps, cursor) : state;
    animateStep(
      baseState,
      step,
      `CCX q${control},q${control2}→q${target}: flips q${target} when q${control}=1 and q${control2}=1`,
      null,
      `Toffoli (${kind}) applied on controls q${control}, q${control2} → target q${target}.`
    );
  };

  const startChallenge = (ch: ParChallenge) => {
    cancelAnimationFrame(animRafRef.current);
    setAnimating(false);
    setTrailResetKey((k) => k + 1);
    setActiveChallengeId(ch.id);
    setBits(ch.bits);
    setSelected(0);
    setControl(0);
    setTarget(ch.bits.length > 1 ? 1 : 0);
    setState(initialState(ch.bits));
    setSteps([]);
    setCursor(0);
    setMeasured(null);
    setShots({});
    setMatrix([]);
    setEquation(`Challenge: ${ch.title} — Reach ${ch.targetLabel} in ≤ ${ch.par} gates`);
    say(`Started challenge: ${ch.title}`);
  };

  const handleShareUrl = async () => {
    const encoded = encodeCircuitParam(bits, steps.slice(0, cursor));
    const url = new URL(window.location.href);
    url.searchParams.set('c', encoded);
    window.history.replaceState(null, '', url.toString());
    try {
      await navigator.clipboard.writeText(url.toString());
      toast.success('Shareable circuit URL copied!');
    } catch {
      toast.success('Shareable URL updated in address bar.');
    }
  };
  const startLesson = (lesson: LessonDef) => {
    setAnimating(false);
    setTrailResetKey((k) => k + 1);
    setActiveLessonId(lesson.id);
    setLessonStepIndex(0);
    setBits(lesson.initialBits);
    setSelected(0);
    setControl(0);
    setControl2(lesson.qubits > 2 ? 1 : 0);
    setTarget(lesson.qubits > 1 ? 1 : 0);
    setState(initialState(lesson.initialBits));
    setSteps([]);
    setCursor(0);
    setMeasured(null);
    setShots({});
    setMatrix([]);
    setEquation(`Lesson: ${lesson.title} — Initialized |${lesson.initialBits.join('')}⟩`);
    say(`Started lesson: ${lesson.title}`);
  };

  const lessonNext = () => {
    const lesson = LESSONS.find((l) => l.id === activeLessonId) || LESSONS[0];
    if (lessonStepIndex >= lesson.steps.length) return;
    const item = lesson.steps[lessonStepIndex];
    if (item.step) {
      const baseState = cursor < steps.length ? replaySteps(bits, steps, cursor) : state || initialState(bits);
      animateStep(baseState, item.step, `${item.title}: ${item.step.label}`, null, `${item.title}: ${item.explanation}`);
    }
    setLessonStepIndex((i) => i + 1);
  };

  const lessonPrev = () => {
    if (lessonStepIndex <= 0) return;
    const nextIdx = lessonStepIndex - 1;
    setLessonStepIndex(nextIdx);
    scrubTo(nextIdx);
  };

  const scrubTo = (nextCursor: number) => {
    const clamped = Math.max(0, Math.min(steps.length, nextCursor));
    setCursor(clamped);
    setState(replaySteps(bits, steps, clamped));
    setMeasured(null);
    setEquation(
      clamped === 0
        ? `Initial register |${bits.join('')}⟩`
        : `Step ${clamped}/${steps.length}: ${steps[clamped - 1].label}`
    );
  };

  const undo = () => {
    if (!steps.length) return;
    const removed = steps[steps.length - 1];
    const rest = steps.slice(0, -1);
    setRedoStack((r) => [removed, ...r]);
    setSteps(rest);
    setCursor(rest.length);
    setState(replaySteps(bits, rest));
    setMeasured(null);
    say('Undid last gate.');
  };

  const redo = () => {
    if (!redoStack.length) return;
    const [nextStep, ...remaining] = redoStack;
    const nextSteps = [...steps, nextStep];
    setRedoStack(remaining);
    setSteps(nextSteps);
    setCursor(nextSteps.length);
    setState(replaySteps(bits, nextSteps));
    setMeasured(null);
    say(`Redid gate: ${nextStep.label}`);
  };

  const deleteAtCursor = () => {
    if (cursor <= 0 || cursor > steps.length) return;
    const nextSteps = steps.filter((_, idx) => idx !== cursor - 1);
    setSteps(nextSteps);
    const nextCursor = Math.min(cursor - 1, nextSteps.length);
    setCursor(nextCursor);
    setState(replaySteps(bits, nextSteps, nextCursor));
    setMeasured(null);
    say(`Deleted gate at step ${cursor}.`);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ bits, steps }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaizenq-quantum-${bits.length}q.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Circuit exported as JSON.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as { bits?: unknown; steps?: unknown };
        if (!Array.isArray(parsed.bits) || !Array.isArray(parsed.steps) || parsed.bits.length < 1 || parsed.bits.length > MAX_QUBITS) {
          toast.error('Invalid circuit JSON (expected 1–5 bits and steps array).');
          return;
        }
        const cleanBits = parsed.bits.map((b) => (b === 1 ? 1 : 0));
        const cleanSteps = parsed.steps as Step[];
        setBits(cleanBits);
        setSteps(cleanSteps);
        setRedoStack([]);
        setCursor(cleanSteps.length);
        setState(replaySteps(cleanBits, cleanSteps));
        setEquation(`Imported circuit (${cleanBits.length} qubits, ${cleanSteps.length} gates)`);
        toast.success('Circuit imported successfully.');
      } catch {
        toast.error('Could not parse circuit JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const replay = async () => {
    if (replaying || !steps.length) return;
    setReplaying(true);
    let st = initialState(bits);
    setState(st);
    setCursor(0);
    say('▶ Replay started: step-by-step state evolution…');
    const delay = Math.round(850 / speed);
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      await new Promise((r) => setTimeout(r, delay));
      st = applyStep(st, s, n);
      setState(st);
      setCursor(i + 1);
      setEquation(`Replay (${speed}×): ${s.label}`);
    }
    setReplaying(false);
    say('Replay complete.');
  };

  const preset = (name: string) => {
    const p = PRESETS.find((item) => item.id === name);
    if (!p) return;
    setBits(p.bs);
    setSelected(0);
    setControl(0);
    setTarget(p.bs.length > 1 ? 1 : 0);
    const st = replaySteps(p.bs, p.seq);
    setState(st);
    setSteps(p.seq);
    setCursor(p.seq.length);
    setMeasured(null);
    setShots({});
    setEquation(p.note);
    setMatrix([]);
    say(p.note);
    checkChallenges(st, p.bs.length);
  };

  const measure = (times = 1) => {
    if (!state) return;
    const sampled = sampleShots(probs, n, times);
    const counts = { ...shots };
    for (const [k, v] of Object.entries(sampled.counts)) {
      counts[k] = (counts[k] || 0) + v;
    }
    setShots(counts);
    setMeasured(sampled.last);
    if (times === 1) {
      const idx = parseInt(sampled.last, 2);
      setCollapseSignal((s) => s + 1);
      setState(collapseToBasis(state, sampled.last));
      setEquation(
        `Born rule collapse: P(|${sampled.last}⟩) = ${fmt(probs[idx])} → measured |${sampled.last}⟩`
      );
      say(`Collapsed to |${sampled.last}⟩.`);
    } else {
      say(`Sampled ${times} non-destructive shots. Compare histogram with theory.`);
    }
  };

  const reset = () => {
    setState(null);
    setSteps([]);
    setCursor(0);
    setMeasured(null);
    setShots({});
    setEquation('Classical register: b ∈ {0, 1}ⁿ');
    setMatrix([]);
    say('Lab reset.');
  };

  const handleCopyQasm = async () => {
    const qasm = toOpenQasm(n, bits, steps.slice(0, cursor));
    try {
      await navigator.clipboard.writeText(qasm);
      setCopiedQasm(true);
      toast.success('OpenQASM 2.0 circuit copied!');
      setTimeout(() => setCopiedQasm(false), 1800);
    } catch {
      toast.error('Failed to copy OpenQASM.');
    }
  };

  // Keyboard shortcuts: H, X, Y, Z, S, T
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!state || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const k = e.key.toUpperCase();
      if (k in GATES) {
        e.preventDefault();
        gate(k);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gate, state]);

  return (
    <div className="ql-root relative w-full min-h-[calc(100vh-56px)] font-sans antialiased bg-[#f4f6fc] dark:bg-[#050816] text-slate-900 dark:text-slate-100 p-2 sm:p-4 pb-20 lg:pb-4 flex flex-col">
      <SEOHead
        title="KaizenQ 3D Quantum Lab | Interactive State-Vector Simulator"
        description="Interactive 1–3 qubit state-vector quantum simulator with drag-to-orbit 3D Bloch spheres, Dirac notation, circuit timeline, and OpenQASM 2.0 export."
      />

      {/* Screen-reader live state readout */}
      <div className="sr-only" aria-live="polite">
        {state
          ? `Active quantum state ${stateEq}. ${reds
              .map((r, i) => `Qubit ${i}: theta ${fmt(r.theta, 0)} degrees, phi ${fmt(r.phi, 0)} degrees.`)
              .join(' ')}`
          : 'Classical register ready. Convert bits to qubits to begin.'}
      </div>

      <div className="w-full flex-1 flex flex-col gap-4">
        {/* Compact Canvas Action Bar (no duplicate logo/brand/menu) */}
        <div className="pb-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher */}
            <div
              role="group"
              aria-label="Lab Mode"
              className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              {(['learn', 'free', 'challenge'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m);
                    if (m === 'challenge') {
                      setActiveInspectorTab('challenges');
                      setOutputOpen(true);
                    }
                    if (m === 'learn') {
                      const l = LESSONS.find((item) => item.id === activeLessonId) || LESSONS[0];
                      startLesson(l);
                    }
                  }}
                  className={`px-2 py-1 rounded-md text-xs font-medium capitalize cursor-pointer transition-colors ${
                    mode === m
                      ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-400'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <select
              aria-label="Load preset experiment"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  preset(e.target.value);
                  e.target.value = '';
                }
              }}
              className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="" disabled>
                Presets…
              </option>
              {PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-400">
              <Award className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              {xp} XP ({completedCount}/4)
            </span>

            <button
              type="button"
              onClick={() => {
                const encoded = encodeCircuitParam(bits, steps.slice(0, cursor));
                navigate(`/quantum-lab/3d?c=${encodeURIComponent(encoded)}&v=${stageView}`);
              }}
              title="Open dedicated full-screen 3D Quantum Stage page"
              className="h-8 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Full 3D</span>
            </button>

            <button
              type="button"
              onClick={() => setNoise((prev) => ({ ...prev, enabled: !prev.enabled }))}
              title="Toggle density-matrix Noise Mode"
              className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                noise.enabled
                  ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-400'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Waves className="w-3.5 h-3.5" />
              <span>{noise.enabled ? 'Noise On' : 'Noise'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPropertiesOpen((v) => !v)}
              title="Toggle qubit properties panel"
              className={`hidden lg:inline-flex h-8 px-2.5 rounded-lg border text-xs font-medium items-center gap-1.5 cursor-pointer ${
                propertiesOpen
                  ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-400'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span>Properties</span>
            </button>

            <button
              type="button"
              onClick={handleShareUrl}
              title="Copy shareable circuit URL"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer hover:border-cyan-500"
              aria-label="Share circuit link"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setTourStep(0)}
              title="Open 4-step guided tour"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center cursor-pointer hover:border-cyan-500"
              aria-label="Open guided tour"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {state && (
              <button
                type="button"
                onClick={reset}
                title="Reset quantum register"
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-cyan-500 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Noise Mode Controls Bar */}
        {noise.enabled && (
          <div className="py-2.5 border-b border-slate-200/60 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-heading font-bold text-amber-700 dark:text-amber-300">
                Noise Channel (Density Matrix):
              </span>
              {(['bit-flip', 'phase-flip', 'depolarizing'] as NoiseKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setNoise((prev) => ({ ...prev, kind: k }))}
                  className={`ql-focus px-2.5 py-1 rounded-lg font-mono text-[11px] cursor-pointer ${
                    noise.kind === k
                      ? 'bg-amber-500 text-white font-bold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span>p = {Math.round(noise.probability * 100)}%</span>
              <input
                aria-label="Noise probability"
                type="range"
                min={0}
                max={40}
                step={5}
                value={Math.round(noise.probability * 100)}
                onChange={(e) =>
                  setNoise((prev) => ({ ...prev, probability: +e.target.value / 100 }))
                }
                className="ql-focus w-28 accent-amber-500"
              />
            </div>
          </div>
        )}

        {/* Target-State Challenge Mode */}
        {mode === 'challenge' && (
          <ChallengePanel
            activeId={activeChallengeId}
            state={state}
            gateCount={cursor}
            solvedIds={solvedChallenges}
            onSelectChallenge={startChallenge}
          />
        )}

        {/* Interactive Lessons Panel (Learn Mode) */}
        {mode === 'learn' && (
          <LessonPanel
            activeLessonId={activeLessonId}
            lessonStepIndex={lessonStepIndex}
            onSelectLesson={startLesson}
            onNextStep={lessonNext}
            onPrevStep={lessonPrev}
            onRestartLesson={() => {
              const l = LESSONS.find((item) => item.id === activeLessonId) || LESSONS[0];
              startLesson(l);
            }}
          />
        )}

        {/* Main Studio: Gate Dock | Full-Canvas 3D Stage | Optional Properties Panel (opens on selection) */}
        <div
          className={`flex-1 grid grid-cols-1 gap-4 items-start ${
            propertiesOpen
              ? 'lg:grid-cols-[240px_minmax(0,1fr)_304px]'
              : 'lg:grid-cols-[240px_minmax(0,1fr)]'
          }`}
        >
          {/* Left Gate Dock (Desktop) */}
          <div className="hidden lg:block">
            <GateDock
              n={n}
              disabled={!state}
              selected={selected}
              onSelectQubit={setSelected}
              control={control}
              control2={control2}
              target={target}
              onChangeControl={setControl}
              onChangeControl2={setControl2}
              onChangeTarget={setTarget}
              angle={angle}
              onChangeAngle={setAngle}
              onApplyGate={(g) => gate(g)}
              onApplyRot={rot}
              onApplyTwo={two}
              onApplyThree={three}
            />
          </div>

          {/* Center Hero 3D Stage */}
          <section
            aria-label="3D Quantum Stage"
            className="py-2 space-y-4 min-h-[340px] sm:min-h-[420px] flex flex-col justify-between"
          >
            {/* Stage Sub-header: Classical-to-Quantum Register + Spin Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-slate-800/80">
              <div className="flex flex-wrap items-center gap-2">
                {bits.map((b, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={Boolean(state)}
                    onClick={() => setBits(bits.map((x, j) => (j === i ? 1 - x : x)))}
                    aria-label={`Classical bit q${i}, value ${b}`}
                    className={`ql-focus w-11 h-12 rounded-xl border-2 flex flex-col items-center justify-center font-heading font-bold transition-all ${
                      b
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                        : 'border-indigo-500 dark:border-cyan-500 bg-indigo-50 dark:bg-cyan-950/30 text-indigo-700 dark:text-cyan-300'
                    } ${state ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer hover:scale-105'}`}
                  >
                    <span className="text-base leading-none">{b}</span>
                    <span className="text-[9px] font-mono opacity-80">q{i}</span>
                  </button>
                ))}

                {!state && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={n >= MAX_QUBITS}
                      onClick={() => setBits([...bits, 0])}
                      className="ql-focus px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                    >
                      + Qubit (max {MAX_QUBITS})
                    </button>
                    <button
                      type="button"
                      disabled={n <= 1}
                      onClick={() => setBits(bits.slice(0, -1))}
                      className="ql-focus px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => convert()}
                      className="ql-btn ql-btn-primary ql-focus px-4 py-2 text-xs font-heading font-bold"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Convert Bits → Qubits</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {state && !liteMode && (
                  <div
                    role="group"
                    aria-label="3D Stage View"
                    className="inline-flex rounded-xl border border-slate-200/80 dark:border-slate-700/80 p-0.5 text-[11px] font-semibold"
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
                        className={`ql-focus px-2 py-1 rounded-lg cursor-pointer transition-colors ${
                          stageView === v.id
                            ? 'bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-bold'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setResetViewSignal((s) => s + 1)}
                  title="Reset 3D camera view"
                  className="ql-btn ql-btn-surface ql-focus px-2.5 py-1.5 text-xs"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Reset View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLiteMode((v) => !v)}
                  title="Toggle between 3D WebGL and 2D Lite fallback"
                  className={`ql-btn ql-focus px-2.5 py-1.5 text-xs ${
                    liteMode
                      ? 'border border-amber-400 bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'ql-btn-surface'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{liteMode ? '2D Lite' : '3D WebGL'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  className="ql-btn ql-btn-surface ql-focus px-2.5 py-1.5 text-xs"
                >
                  {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{autoRotate ? 'Pause' : 'Spin'}</span>
                </button>
              </div>
            </div>

            {/* 3D Bloch Spheres Stage */}
            {state ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'copy';
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const g = e.dataTransfer.getData('text/plain');
                  if (g) gate(g, selected);
                }}
                className="w-full"
              >
                {liteMode ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 place-items-center py-2">
                    {reds.map((r, i) => (
                      <BlochCanvas2D
                        key={i}
                        vec={r.vec}
                        isDark={isDark}
                        autoRotate={autoRotate}
                        selected={selected === i}
                        onSelect={() => {
                          setSelected(i);
                          setPropertiesOpen(true);
                        }}
                        onDropGate={(g) => {
                          setSelected(i);
                          setPropertiesOpen(true);
                          gate(g, i);
                        }}
                        label={`Qubit ${i}`}
                        sub={`|r|=${fmt(r.len, 2)} • θ=${fmt(r.theta, 0)}° • φ=${fmt(r.phi, 0)}°`}
                      />
                    ))}
                  </div>
                ) : (
                  <Suspense
                    fallback={
                      <div className="h-[360px] sm:h-[420px] flex items-center justify-center text-xs font-mono text-slate-500 dark:text-slate-400">
                        Loading 3D WebGL Quantum Stage…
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
                      noiseActive={noise.enabled}
                      isDark={isDark}
                      selected={selected}
                      autoRotate={autoRotate}
                      animating={animating}
                      resetSignal={resetViewSignal}
                      trailResetKey={trailResetKey}
                      collapseSignal={collapseSignal}
                      onSelect={(i) => {
                        setSelected(i);
                        setPropertiesOpen(true);
                      }}
                    />
                  </Suspense>
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-cyan-500/15 border border-indigo-200 dark:border-cyan-500/30 flex items-center justify-center text-indigo-600 dark:text-cyan-300">
                  <Compass className="w-8 h-8" />
                </div>
                <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">
                  Ready to Launch {n}-Qubit Stage
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                  Toggle your classical bits above and click <strong>Convert Bits → Qubits</strong>, or choose a preset in the top bar to jump straight into Bell or GHZ entanglement.
                </p>
              </div>
            )}

            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
              <span>Drag any sphere to orbit in 3D • Drop gates directly onto a sphere</span>
              <span className="font-mono">Shorter |r| &lt; 1 = Entangled / Mixed</span>
            </div>
          </section>

          {/* Right Properties Panel (Desktop) — opens only when a qubit is selected or toggled */}
          {propertiesOpen && (
            <div className="hidden lg:block space-y-2 border-l border-slate-200 dark:border-slate-800 pl-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Properties · q{selected}
                </span>
                <button
                  type="button"
                  onClick={() => setPropertiesOpen(false)}
                  aria-label="Close properties panel"
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
              <StateInspectorPanel
                n={n}
                hasState={Boolean(state)}
                stateEq={stateEq}
                equation={equation}
                matrix={matrix}
                probs={probs}
                reds={reds}
                conc={conc}
                measured={measured}
                shots={shots}
                noiseActive={noise.enabled}
                onMeasure={measure}
              />
            </div>
          )}
        </div>

        {/* Collapsible Output & Circuit Timeline Panel */}
        <section
          aria-label="Output and Circuit Timeline"
          className="border-t border-slate-200 dark:border-slate-800 pt-2"
        >
          <div className="flex items-center justify-between gap-2 min-h-[40px]">
            <button
              type="button"
              onClick={() => setOutputOpen((v) => !v)}
              aria-expanded={outputOpen}
              className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-cyan-600 dark:hover:text-cyan-400 cursor-pointer"
            >
              <ChevronUp
                className={`w-4 h-4 transition-transform ${outputOpen ? 'rotate-180' : ''}`}
              />
              <span>Output & Circuit Timeline</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {cursor}/{steps.length} steps
              </span>
            </button>

            {state && !outputOpen && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={replay}
                  disabled={!steps.length || replaying}
                  className="h-8 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{replaying ? 'Playing…' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={undo}
                  disabled={!steps.length || replaying}
                  className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Undo</span>
                </button>
              </div>
            )}
          </div>

          {outputOpen && (
            <div className="pt-4 space-y-4">
              {state && (
                <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-xs font-bold uppercase tracking-[0.08em] flex items-center gap-1.5 mr-2">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" />
                  <span>Circuit Timeline</span>
                </h2>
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
                  <span>{replaying ? 'Playing...' : 'Play'}</span>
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

                {/* Speed */}
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-[11px] font-mono">
                  {([0.5, 1, 2] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className={`ql-focus px-2 py-1 cursor-pointer ${
                        speed === sp
                          ? 'bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-bold'
                          : 'bg-white/70 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sp}×
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrubber */}
              <div className="flex-1 min-w-[180px] max-w-md flex items-center gap-2">
                <input
                  aria-label="Timeline step scrubber"
                  type="range"
                  min={0}
                  max={steps.length}
                  value={cursor}
                  disabled={replaying || steps.length === 0}
                  onChange={(e) => scrubTo(+e.target.value)}
                  className="ql-focus w-full accent-indigo-600 dark:accent-cyan-400"
                />
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {cursor}/{steps.length}
                </span>
              </div>

              {/* Undo / Redo / Delete / Import / Export / OpenQASM */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={undo}
                  disabled={!steps.length || replaying}
                  title="Undo last gate"
                  className="ql-btn ql-btn-surface ql-focus px-2 py-1.5 text-xs"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Undo</span>
                </button>
                <button
                  type="button"
                  onClick={redo}
                  disabled={!redoStack.length || replaying}
                  title="Redo gate"
                  className="ql-btn ql-btn-surface ql-focus p-1.5"
                  aria-label="Redo gate"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={deleteAtCursor}
                  disabled={cursor <= 0 || replaying}
                  title="Delete gate at current step"
                  className="ql-btn ql-btn-surface ql-focus p-1.5"
                  aria-label="Delete selected gate"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  title="Export circuit JSON"
                  className="ql-btn ql-btn-surface ql-focus p-1.5"
                  aria-label="Export circuit JSON"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Import circuit JSON"
                  className="ql-btn ql-btn-surface ql-focus p-1.5"
                  aria-label="Import circuit JSON"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportJson}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleCopyQasm}
                  className="ql-btn ql-btn-surface ql-focus px-2.5 py-1.5 text-xs"
                >
                  {copiedQasm ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedQasm ? 'Copied QASM' : 'Copy OpenQASM'}</span>
                </button>
              </div>
            </div>

            {/* SVG Circuit */}
            <div className="overflow-x-auto py-2">
              <svg
                width={Math.max(420, 130 + steps.length * 92)}
                height={n * 54 + 26}
                role="img"
                aria-label="Quantum circuit diagram"
              >
                {bits.map((_, q) => (
                  <g key={q}>
                    <text
                      x={8}
                      y={q * 54 + 38}
                      fontWeight="bold"
                      fontSize={12.5}
                      fill={isDark ? '#22d3ee' : '#4f46e5'}
                    >
                      q{q} |{bits[q]}⟩
                    </text>
                    <line
                      x1={70}
                      y1={q * 54 + 33}
                      x2={120 + steps.length * 92}
                      y2={q * 54 + 33}
                      stroke={isDark ? '#334155' : '#a5b4fc'}
                      strokeWidth={2}
                    />
                  </g>
                ))}
                {steps.map((s, i) => {
                  const x = 100 + i * 92;
                  const active = i < cursor;
                  const op = active ? 1 : 0.35;
                  if (s.gate === 'CCX' && s.a !== undefined && s.b !== undefined && s.c !== undefined) {
                    const ys = [s.a * 54 + 33, s.b * 54 + 33, s.c * 54 + 33];
                    return (
                      <g key={i} opacity={op} onClick={() => scrubTo(i + 1)} className="cursor-pointer">
                        <line
                          x1={x}
                          y1={Math.min(...ys)}
                          x2={x}
                          y2={Math.max(...ys)}
                          stroke="#10b981"
                          strokeWidth={2.5}
                        />
                        <circle cx={x} cy={ys[0]} r={5.5} fill="#10b981" />
                        <circle cx={x} cy={ys[1]} r={5.5} fill="#10b981" />
                        <circle
                          cx={x}
                          cy={ys[2]}
                          r={14}
                          fill={isDark ? '#050816' : '#fff'}
                          stroke="#10b981"
                          strokeWidth={2.5}
                        />
                        <text x={x} y={ys[2] + 5} textAnchor="middle" fontWeight="bold" fill="#10b981">
                          ⊕
                        </text>
                        <text x={x} y={n * 54 + 20} textAnchor="middle" fontSize={10} fill={isDark ? '#94a3b8' : '#4f46e5'}>
                          {s.label}
                        </text>
                      </g>
                    );
                  }
                  if (s.a !== undefined) {
                    return (
                      <g key={i} opacity={op} onClick={() => scrubTo(i + 1)} className="cursor-pointer">
                        <line
                          x1={x}
                          y1={s.a * 54 + 33}
                          x2={x}
                          y2={s.b! * 54 + 33}
                          stroke="#f59e0b"
                          strokeWidth={2.5}
                        />
                        <circle cx={x} cy={s.a * 54 + 33} r={6} fill="#f59e0b" />
                        <circle
                          cx={x}
                          cy={s.b! * 54 + 33}
                          r={14}
                          fill={isDark ? '#050816' : '#fff'}
                          stroke="#f59e0b"
                          strokeWidth={2.5}
                        />
                        <text
                          x={x}
                          y={s.b! * 54 + 38}
                          textAnchor="middle"
                          fontWeight="bold"
                          fill="#f59e0b"
                        >
                          {s.gate === 'SWAP' ? '×' : s.gate === 'CZ' ? 'Z' : '⊕'}
                        </text>
                        <text
                          x={x}
                          y={n * 54 + 20}
                          textAnchor="middle"
                          fontSize={10}
                          fill={isDark ? '#94a3b8' : '#4f46e5'}
                        >
                          {s.label}
                        </text>
                      </g>
                    );
                  }
                  return (
                    <g key={i} opacity={op} onClick={() => scrubTo(i + 1)} className="cursor-pointer">
                      <rect
                        x={x - 24}
                        y={s.q! * 54 + 12}
                        width={48}
                        height={42}
                        rx={10}
                        fill={isDark ? '#0891b2' : '#4f46e5'}
                      />
                      <text
                        x={x}
                        y={s.q! * 54 + 38}
                        textAnchor="middle"
                        fontWeight="bold"
                        fill="#fff"
                        fontSize={s.gate.length > 2 ? 10.5 : 14}
                      >
                        {s.gate}
                        {s.deg ? `${s.deg}°` : ''}
                      </text>
                      <text
                        x={x}
                        y={n * 54 + 20}
                        textAnchor="middle"
                        fontSize={10}
                        fill={isDark ? '#94a3b8' : '#4f46e5'}
                      >
                        {s.label}
                      </text>
                    </g>
                  );
                })}
                {steps.length === 0 && (
                  <text x={90} y={38} fontSize={12.5} fill={isDark ? '#64748b' : '#4f46e5'}>
                    Apply a quantum gate to build your circuit…
                  </text>
                )}
              </svg>
            </div>
            </div>
          )}

          {/* Detailed Inspector Tabs (Desktop) */}
          <div className="hidden lg:block pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/70 dark:border-slate-800 pb-3">
            {[
              { id: 'state' as const, label: 'State Vector & Interference' },
              { id: 'density' as const, label: 'Reduced Density & Entropy' },
              { id: 'challenges' as const, label: `Guided Missions (${completedCount}/4)` },
              { id: 'log' as const, label: 'Execution Log' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveInspectorTab(tab.id)}
                className={`ql-focus px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  activeInspectorTab === tab.id
                    ? 'bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeInspectorTab === 'state' && state && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
                    {['Basis', 'Amplitude α', '|α|', 'Phase ∠α', 'P = |α|²', 'Interference Re(α)'].map(
                      (h) => (
                        <th
                          key={h}
                          className="p-2.5 border border-slate-200 dark:border-slate-800 text-left font-bold"
                        >
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {state.map((a, i) => {
                    const m = mag(a);
                    const ph = phaseDeg(a);
                    return (
                      <tr key={i} className={`font-mono tabular-nums ${m < 0.0005 ? 'opacity-45' : ''}`}>
                        <td className="p-2.5 border border-slate-200 dark:border-slate-800 font-bold">
                          |{basis(i, n)}⟩
                        </td>
                        <td className="p-2.5 border border-slate-200 dark:border-slate-800">{fmtC(a)}</td>
                        <td className="p-2.5 border border-slate-200 dark:border-slate-800">{fmt(m)}</td>
                        <td className="p-2.5 border border-slate-200 dark:border-slate-800">
                          {fmt(ph, 0)}°
                        </td>
                        <td className="p-2.5 border border-slate-200 dark:border-slate-800">
                          {(probs[i] * 100).toFixed(1)}%
                        </td>
                        <td className="p-2.5 border border-slate-200 dark:border-slate-800 min-w-[160px]">
                          <div className="relative h-3 bg-slate-100 dark:bg-slate-800 rounded-full">
                            <div className="absolute left-1/2 top-0 w-0.5 h-3 bg-slate-400" />
                            <div
                              className={`absolute top-0.5 h-2 rounded-full transition-all duration-300 ${
                                a.re >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                              style={{
                                left: a.re >= 0 ? '50%' : `${50 + a.re * 50}%`,
                                width: `${Math.abs(a.re) * 50}%`,
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeInspectorTab === 'density' && state && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
                    {['Qubit', '⟨X⟩', '⟨Y⟩', '⟨Z⟩', 'Purity Tr(ρ²)', 'Entropy S (bits)', 'Reduced ρ diag'].map(
                      (h) => (
                        <th
                          key={h}
                          className="p-2.5 border border-slate-200 dark:border-slate-800 text-left font-bold"
                        >
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {reds.map((r, i) => (
                    <tr key={i} className="font-mono tabular-nums">
                      <td className="p-2.5 border border-slate-200 dark:border-slate-800 font-bold">
                        q{i}
                      </td>
                      <td className="p-2.5 border border-slate-200 dark:border-slate-800">
                        {fmt(r.vec[0])}
                      </td>
                      <td className="p-2.5 border border-slate-200 dark:border-slate-800">
                        {fmt(r.vec[1])}
                      </td>
                      <td className="p-2.5 border border-slate-200 dark:border-slate-800">
                        {fmt(r.vec[2])}
                      </td>
                      <td className="p-2.5 border border-slate-200 dark:border-slate-800">
                        {fmt(r.purity)}
                      </td>
                      <td className="p-2.5 border border-slate-200 dark:border-slate-800">
                        {fmt(r.entropy)}
                      </td>
                      <td className="p-2.5 border border-slate-200 dark:border-slate-800">
                        ({fmt(r.r00)}, {fmt(r.r11)})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeInspectorTab === 'challenges' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MISSIONS.map((ch) => (
                <div
                  key={ch.id}
                  className={`p-4 rounded-xl border flex items-start gap-3 ${
                    done[ch.id]
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {done[ch.id] ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="text-xs font-extrabold flex items-center gap-2">
                      <span>{ch.title}</span>
                      <span className="text-amber-600 dark:text-amber-400 font-mono">
                        +{ch.pts} XP
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Info className="w-3 h-3 shrink-0" />
                      <span>{ch.hint}</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeInspectorTab === 'log' && (
            <div className="space-y-1 font-mono text-xs">
              {log.map((l, i) => (
                <div
                  key={i}
                  className={
                    i === 0
                      ? 'text-indigo-600 dark:text-cyan-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {i === 0 ? '▶ ' : '• '}
                  {l}
                </div>
              ))}
            </div>
          )}
          </div>
            </div>
          )}
        </section>
      </div>

      {/* Mobile Bottom Sheet (< lg): Zero-blur solid surface + collapsed by default so 3D stage stays unobstructed */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 rounded-t-2xl border-t border-slate-200 dark:border-slate-800 bg-white/98 dark:bg-[#080d1f]/98 shadow-2xl">
        <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'gates', label: 'Gates' },
                { id: 'telemetry', label: 'State & Prob' },
                { id: 'inspector', label: 'Missions & Log' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (mobileSheetOpen && mobileSheetTab === t.id) {
                    setMobileSheetOpen(false);
                  } else {
                    setMobileSheetTab(t.id);
                    setMobileSheetOpen(true);
                  }
                }}
                className={`ql-focus px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                  mobileSheetOpen && mobileSheetTab === t.id
                    ? 'bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setMobileSheetOpen((v) => !v)}
            aria-label={mobileSheetOpen ? 'Collapse bottom sheet' : 'Expand bottom sheet'}
            className="ql-focus p-1.5 rounded-lg text-slate-500 dark:text-slate-300 cursor-pointer"
          >
            <ChevronUp
              className={`w-4 h-4 transition-transform ${mobileSheetOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {mobileSheetOpen && (
          <div className="max-h-[42vh] overflow-y-auto overscroll-contain p-3 space-y-3">
            {mobileSheetTab === 'gates' && (
              <GateDock
                n={n}
                disabled={!state}
                selected={selected}
                onSelectQubit={setSelected}
                control={control}
                control2={control2}
                target={target}
                onChangeControl={setControl}
                onChangeControl2={setControl2}
                onChangeTarget={setTarget}
                angle={angle}
                onChangeAngle={setAngle}
                onApplyGate={(g) => gate(g)}
                onApplyRot={rot}
                onApplyTwo={two}
                onApplyThree={three}
              />
            )}
            {mobileSheetTab === 'telemetry' && (
              <StateInspectorPanel
                n={n}
                hasState={Boolean(state)}
                stateEq={stateEq}
                equation={equation}
                matrix={matrix}
                probs={probs}
                reds={reds}
                conc={conc}
                measured={measured}
                shots={shots}
                noiseActive={noise.enabled}
                onMeasure={measure}
              />
            )}
            {mobileSheetTab === 'inspector' && (
              <div className="space-y-3">
                <div className="space-y-2">
                  {MISSIONS.map((ch) => (
                    <div
                      key={ch.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-2"
                    >
                      {done[ch.id] ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="text-xs">
                        <div className="font-bold">
                          {ch.title}{' '}
                          <span className="text-amber-600 dark:text-amber-400 font-mono">
                            +{ch.pts} XP
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{ch.hint}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-1 font-mono text-[11px] border-t border-slate-200 dark:border-slate-800 pt-2">
                  {log.slice(0, 5).map((l, i) => (
                    <div key={i} className="text-slate-600 dark:text-slate-300">
                      {i === 0 ? '▶ ' : '• '}
                      {l}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4-Step Guided Tour */}
      <GuidedTour
        step={tourStep}
        onNext={() => (tourStep >= 3 ? finishTour() : setTourStep((s) => s + 1))}
        onSkip={finishTour}
      />
    </div>
  );
}

export default QuantumLab;
