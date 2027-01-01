import React, { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Maximize2,
  Pause,
  Play,
  Redo2,
  Save,
  Share2,
  SkipBack,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/contexts/ThemeContext';
import { SEOHead } from '@/components/seo/SEOHead';
import type { StageView } from '@/components/quantum/QuantumStage3D';
import { BlochCanvas2D } from '@/components/quantum/BlochCanvas2D';
import { ChallengePanel } from '@/components/quantum/ChallengePanel';
import { CircuitEditor } from '@/components/quantum/CircuitEditor';
import { GatePalette } from '@/components/quantum/GatePalette';
import { LabPage, labCard, labMuted, Segmented } from '@/components/quantum/LabUI';
import { LessonPanel } from '@/components/quantum/LessonPanel';
import { ResultsPanel } from '@/components/quantum/ResultsPanel';
import { CHALLENGES, checkChallenge, type Challenge } from '@/quantum/challenges';
import { ACTIVE_CIRCUIT_KEY, circuitReducer, gateOperands, makeStep, MAX_STEPS, newCircuit } from '@/quantum/circuitModel';
import { basis, fmt, fmtC, mag, phaseDeg } from '@/quantum/complex';
import {
  applyStep,
  collapseToBasis,
  concurrence,
  formatDirac,
  probabilities,
  reducedDensity,
  replaySteps,
  sampleShots,
  toOpenQasm,
} from '@/quantum/engine';
import { GATES } from '@/quantum/gates';
import { noisyDensity, probabilitiesFromDensity, reducedFromDensity } from '@/quantum/noise';
import { LESSONS, PRESETS } from '@/quantum/presets';
import { markDone } from '@/quantum/progress';
import { decodeCircuitParam, encodeCircuitParam, sanitizeCircuit } from '@/quantum/share';
import type { LessonDef, NoiseConfig, NoiseKind, Step } from '@/quantum/types';
import { isLocalProject, listLabProjects, saveLabProject, updateLabProject, type LabProjectRecord } from '@/services/labProjectService';
import '@/quantum/tokens.css';

const QuantumStage3D = lazy(() => import('@/components/quantum/QuantumStage3D'));

type Mode = 'build' | 'lesson' | 'challenge';
type DetailTab = 'state' | 'qubits' | 'qasm';

const INTRO_KEY = 'kq_quantum_tour_done';
const GATE_MS = 450;

const NOISE: Array<{ id: NoiseKind; label: string; text: string }> = [
  { id: 'depolarizing', label: 'Depolarizing', text: 'The qubit drifts towards a random state.' },
  { id: 'bit-flip', label: 'Bit flip', text: 'A 0 sometimes becomes 1, and the other way round.' },
  { id: 'phase-flip', label: 'Phase flip', text: 'The sign of |1⟩ sometimes changes.' },
];

const lessonSteps = (l: LessonDef): Step[] => l.steps.flatMap((s) => (s.step ? [s.step] : []));

const sameSteps = (a: Step[], b: Step[]) =>
  a.length === b.length && a.every((s, i) => s.label === b[i].label);

function hasWebGL(): boolean {
  try {
    const cv = document.createElement('canvas');
    return Boolean(cv.getContext('webgl2') || cv.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Plain words for the gate that just ran. */
function explainStep(s: Step): string {
  switch (s.gate) {
    case 'CNOT':
      return `CNOT flips q${s.b} in every part of the state where q${s.a} is 1.`;
    case 'CZ':
      return `CZ changes the sign where q${s.a} and q${s.b} are both 1. Probabilities stay the same.`;
    case 'CU1':
      return `Controlled phase turns the part where q${s.a} and q${s.b} are both 1 by ${s.deg}°.`;
    case 'SWAP':
      return `SWAP exchanges the states of q${s.a} and q${s.b}.`;
    case 'CCX':
      return `Toffoli flips q${s.c} only where q${s.a} and q${s.b} are both 1.`;
    case 'Rx':
    case 'Ry':
    case 'Rz':
      return `${s.gate} turns q${s.q} by ${s.deg}° around the ${s.gate[1].toUpperCase()} axis.`;
    default:
      return `${GATES[s.gate]?.name ?? s.gate} on q${s.q}. ${GATES[s.gate]?.desc ?? ''}`;
  }
}

/** Runs 0 → 1 after each `start()`, for turning the spheres through a gate. */
function useGateProgress() {
  const [t, setT] = useState(1);
  const raf = useRef(0);
  const start = useCallback(() => {
    cancelAnimationFrame(raf.current);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const begin = performance.now();
    setT(0.001);
    const tick = (now: number) => {
      const x = Math.max(0.001, Math.min(1, (now - begin) / GATE_MS));
      setT(x < 1 ? 1 - (1 - x) ** 3 : 1);
      if (x < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }, []);
  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    setT(1);
  }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return { t, start, stop };
}

function initialSetup(params: URLSearchParams) {
  const lesson = LESSONS.find((l) => l.id === params.get('lesson'));
  if (lesson) {
    return {
      mode: 'lesson' as Mode,
      circuit: newCircuit({ bits: lesson.initialBits, steps: lessonSteps(lesson) }, 0),
      badLink: false,
    };
  }
  const challenge = CHALLENGES.find((c) => c.id === params.get('challenge'));
  if (challenge) {
    return {
      mode: 'challenge' as Mode,
      circuit: newCircuit({ bits: challenge.bits, steps: [] }),
      badLink: false,
    };
  }
  const shared = params.get('c');
  const decoded = shared ? decodeCircuitParam(shared) : null;
  return {
    mode: 'build' as Mode,
    circuit: newCircuit(decoded ?? { bits: [0, 0], steps: [] }),
    badLink: Boolean(shared) && !decoded,
  };
}

export function QuantumLab() {
  const [params] = useSearchParams();
  const isDark = useTheme().resolvedTheme === 'dark';
  const [setup] = useState(() => initialSetup(params));

  const [circuit, dispatch] = useReducer(circuitReducer, setup.circuit);
  const { bits, steps, cursor } = circuit;
  const n = bits.length;

  const [mode, setMode] = useState<Mode>(setup.mode);
  const [lesson, setLesson] = useState<LessonDef>(
    () => LESSONS.find((l) => l.id === params.get('lesson')) ?? LESSONS[0]
  );
  const [challenge, setChallenge] = useState<Challenge>(
    () => CHALLENGES.find((c) => c.id === params.get('challenge')) ?? CHALLENGES[0]
  );
  const [selectedRaw, setSelected] = useState(0);
  const [wiresRaw, setWires] = useState<[number, number, number]>([0, 2, 1]);
  const [angle, setAngle] = useState(90);
  const [noise, setNoise] = useState<NoiseConfig>({ enabled: false, kind: 'depolarizing', probability: 0.05 });
  const [view, setView] = useState<StageView>('bloch');
  const [webgl] = useState(hasWebGL);
  const [spin, setSpin] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [tab, setTab] = useState<DetailTab>('state');
  const [outcome, setOutcome] = useState<{ counts: Record<string, number>; measured: string | null }>({
    counts: {},
    measured: null,
  });
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return localStorage.getItem(INTRO_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [saving, setSaving] = useState<'closed' | 'open' | 'busy'>('closed');
  const [title, setTitle] = useState('');
  const savedRef = useRef<LabProjectRecord | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const progress = useGateProgress();

  // Selections can point at a qubit that was just removed.
  const selected = Math.min(selectedRaw, n - 1);
  const wires = useMemo<[number, number, number]>(() => {
    const used = new Set<number>();
    return wiresRaw.map((q) => {
      let pick = q < n && !used.has(q) ? q : Array.from({ length: n }, (_, i) => i).find((i) => !used.has(i)) ?? 0;
      used.add(pick);
      return pick;
    }) as [number, number, number];
  }, [wiresRaw, n]);
  // With two qubits the middle slot is unused: control and target must differ.
  const control = wires[0];
  const target = n === 2 ? 1 - control : wires[2];

  // Everything shown is derived from the circuit, so the view can never drift from it.
  const finalState = useMemo(() => replaySteps(bits, steps, cursor), [bits, steps, cursor]);
  const state = useMemo(() => {
    if (outcome.measured) return collapseToBasis(finalState, outcome.measured);
    if (progress.t >= 1 || cursor === 0) return finalState;
    return applyStep(replaySteps(bits, steps, cursor - 1), steps[cursor - 1], n, progress.t);
  }, [finalState, outcome.measured, progress.t, bits, steps, cursor, n]);

  const rho = useMemo(
    () => (noise.enabled ? noisyDensity(bits, steps.slice(0, cursor), noise) : null),
    [noise, bits, steps, cursor]
  );
  const probs = useMemo(() => (rho ? probabilitiesFromDensity(rho) : probabilities(finalState)), [rho, finalState]);
  const reds = useMemo(
    () =>
      bits.map((_, q) =>
        rho && !outcome.measured ? reducedFromDensity(rho, q, n) : reducedDensity(state, q, n)
      ),
    [rho, outcome.measured, state, bits, n]
  );
  const conc = noise.enabled ? null : concurrence(state, n);
  const check = useMemo(
    () => checkChallenge(challenge, bits, steps.slice(0, cursor)),
    [challenge, bits, steps, cursor]
  );
  const lessonInSync =
    sameSteps(steps, lessonSteps(lesson)) && bits.join() === lesson.initialBits.join();

  const clearOutcome = useCallback(() => setOutcome({ counts: {}, measured: null }), []);

  // Old measurements say nothing about a changed circuit.
  useEffect(clearOutcome, [bits, steps, cursor, noise, clearOutcome]);

  useEffect(() => {
    if (setup.badLink) toast.error('This circuit link is damaged, so an empty circuit was opened.');
  }, [setup]);

  // Opened from My Projects: saving should update that project, not make a copy.
  const projectId = params.get('project');
  useEffect(() => {
    if (!projectId) return;
    let live = true;
    void listLabProjects().then(({ items }) => {
      const project = items.find((p) => p.id === projectId && p.type === 'quantum');
      if (!live || !project) return;
      savedRef.current = project;
      setTitle(project.title);
    });
    return () => {
      live = false;
    };
  }, [projectId]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_CIRCUIT_KEY, JSON.stringify({ bits, steps }));
    } catch {
      // Only the assistant's context is lost.
    }
  }, [bits, steps]);

  useEffect(() => {
    if (mode === 'build' && steps.length > 0) markDone('topics', 'studio');
  }, [mode, steps.length]);

  useEffect(() => {
    if (mode === 'challenge' && check.solved) markDone('challenges', challenge.id);
    if (mode === 'lesson' && lessonInSync && cursor === steps.length) markDone('lessons', lesson.id);
  }, [mode, check.solved, challenge.id, lessonInSync, cursor, steps.length, lesson.id]);

  /** Change the circuit. Playback always stops, so the two cannot fight. */
  const edit = useCallback(
    (action: Parameters<typeof dispatch>[0]) => {
      setPlaying(false);
      progress.stop();
      dispatch(action);
    },
    [progress.stop]
  );

  const addStep = useCallback(
    (step: Step) => {
      if (steps.length >= MAX_STEPS) {
        toast.error(`A circuit can have up to ${MAX_STEPS} gates.`);
        return;
      }
      edit({ type: 'add', step });
      progress.start();
    },
    [edit, progress.start, steps.length]
  );

  const addGate = useCallback(
    (gate: string, dropOn?: number) => {
      const operands = gateOperands(gate);
      if (!operands) return;
      if (operands.length === 1) {
        const q = dropOn ?? selected;
        setSelected(q);
        addStep(makeStep(gate, [q], angle));
        return;
      }
      if (operands.length > n) {
        toast.error(`This gate needs ${operands.length} qubits. Add a qubit first.`);
        return;
      }
      const t = dropOn ?? target;
      const others = [control, ...(n > 2 ? [wires[1]] : []), ...bits.map((_, i) => i)].filter(
        (q, i, all) => q !== t && all.indexOf(q) === i
      );
      addStep(makeStep(gate, [...others.slice(0, operands.length - 1), t], angle));
    },
    [addStep, angle, bits, control, n, selected, target, wires]
  );

  const goTo = useCallback(
    (next: number) => {
      setPlaying(false);
      dispatch({ type: 'scrub', cursor: next });
      if (next === cursor + 1) progress.start();
      else progress.stop();
    },
    [cursor, progress.start, progress.stop]
  );

  useEffect(() => {
    if (!playing) return;
    if (cursor >= steps.length) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => {
      dispatch({ type: 'scrub', cursor: cursor + 1 });
      progress.start();
    }, 900);
    return () => clearTimeout(id);
  }, [playing, cursor, steps.length, progress.start]);

  const togglePlay = () => {
    if (!playing && cursor >= steps.length) goTo(0);
    setPlaying(!playing);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest('input, select, textarea, [contenteditable="true"], [role="dialog"]')) return;
      const key = e.key.toUpperCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === 'Z' || key === 'Y') {
          e.preventDefault();
          edit({ type: key === 'Y' || e.shiftKey ? 'redo' : 'undo' });
        }
        return;
      }
      if (!e.altKey && ['H', 'X', 'Y', 'Z', 'S', 'T'].includes(key)) {
        e.preventDefault();
        addGate(key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [addGate, edit]);

  const openLesson = (l: LessonDef) => {
    setMode('lesson');
    setLesson(l);
    edit({ type: 'load', doc: { bits: l.initialBits, steps: lessonSteps(l) }, cursor: 0 });
  };
  const openChallenge = (c: Challenge) => {
    setMode('challenge');
    setChallenge(c);
    edit({ type: 'load', doc: { bits: c.bits, steps: [] } });
  };

  const measure = (shots: number) => {
    progress.stop();
    setPlaying(false);
    const { counts, last } = sampleShots(probs, n, shots);
    if (shots === 1) setOutcome({ counts: {}, measured: last });
    else setOutcome({ counts, measured: null });
  };

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(done);
    } catch {
      toast.error('Your browser blocked copying. Select the text and copy it yourself.');
    }
  };

  const share = () => {
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set('c', encodeCircuitParam(bits, steps));
    void copy(url.toString(), 'Link copied. Anyone who opens it sees this circuit.');
  };

  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ bits, steps }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaizenq-circuit-${n}q.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { bits?: unknown; steps?: unknown };
      const clean = sanitizeCircuit(parsed.bits, parsed.steps);
      if (!clean) throw new Error('invalid');
      setMode('build');
      edit({ type: 'load', doc: clean });
      toast.success(`Opened a circuit with ${clean.bits.length} qubits and ${clean.steps.length} gates.`);
    } catch {
      toast.error('This file is not a KaizenQ circuit. Choose a file you downloaded from this page.');
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = title.trim();
    if (!name) return;
    setSaving('busy');
    try {
      const data = { bits, steps };
      const previous = savedRef.current;
      savedRef.current =
        previous && previous.title === name
          ? await updateLabProject(previous, { data })
          : await saveLabProject({ title: name, type: 'quantum', data });
      toast.success(
        isLocalProject(savedRef.current.id)
          ? 'Saved in this browser. Sign in to keep projects in your account.'
          : 'Saved to My Projects.'
      );
      setSaving('closed');
    } catch {
      toast.error('The circuit could not be saved. Check your connection and try again.');
      setSaving('open');
    }
  };

  const closeIntro = () => {
    setShowIntro(false);
    try {
      localStorage.setItem(INTRO_KEY, '1');
    } catch {
      // It will show again next time.
    }
  };

  const activeStep = cursor > 0 ? steps[cursor - 1] : null;
  const iconButton = 'ql-btn ql-btn-surface ql-focus h-9 w-9';
  const textButton = 'ql-btn ql-btn-surface ql-focus h-9 px-3 text-[13px]';
  const cell = 'px-3 py-2 text-left whitespace-nowrap';

  return (
    <LabPage wide>
      <SEOHead
        title="Quantum Circuit Studio | KaizenQ"
        description="Build and simulate 1–5 qubit quantum circuits with drag-and-drop gates, live Bloch spheres, measurement, noise and OpenQASM export."
      />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-heading text-2xl font-extrabold tracking-tight">Circuit Studio</h1>
          <Segmented
            label="Studio mode"
            value={mode}
            options={[
              { id: 'build', label: 'Build' },
              { id: 'lesson', label: 'Lessons' },
              { id: 'challenge', label: 'Challenges' },
            ]}
            onChange={(m) => {
              if (m === 'lesson') openLesson(lesson);
              else if (m === 'challenge') openChallenge(challenge);
              else setMode('build');
            }}
          />
        </div>

        {showIntro && mode === 'build' && (
          <div className={`${labCard} flex items-start gap-3 p-4`}>
            <ol className="grid flex-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              <li><strong>1. Add a gate.</strong> Click H, or drag it onto a line.</li>
              <li><strong>2. Watch the sphere.</strong> Its arrow shows the qubit’s state.</li>
              <li><strong>3. Measure.</strong> Compare the result with the prediction.</li>
            </ol>
            <button type="button" onClick={closeIntro} aria-label="Hide these tips" className="ql-focus -m-1 p-2 rounded-lg cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {mode === 'lesson' && (
          <LessonPanel lesson={lesson} done={cursor} inSync={lessonInSync} onSelect={openLesson} onGo={goTo} />
        )}
        {mode === 'challenge' && (
          <ChallengePanel
            challenge={challenge}
            fidelity={check.fidelity}
            solved={check.solved}
            sameStart={check.sameStart}
            badGate={check.badGate}
            gateCount={cursor}
            onSelect={openChallenge}
          />
        )}

        {/* On a phone: circuit, gates, spheres, results. On a laptop: three columns. */}
        <div className="grid items-start gap-4 lg:grid-cols-[15.5rem_minmax(0,1fr)] xl:grid-cols-[15.5rem_minmax(0,1fr)_18.5rem]">
          <section aria-label="Circuit" className={`${labCard} min-w-0 p-3 sm:p-4 space-y-3 lg:col-start-2 lg:row-start-1`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => goTo(0)} disabled={cursor === 0} aria-label="Go to the start" title="Go to the start" className={iconButton}>
                  <SkipBack className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => goTo(cursor - 1)} disabled={cursor === 0} aria-label="One gate back" title="One gate back" className={iconButton}>
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button type="button" onClick={togglePlay} disabled={!steps.length} className="ql-btn ql-btn-primary ql-focus h-9 px-3 text-[13px]">
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button type="button" onClick={() => goTo(cursor + 1)} disabled={cursor >= steps.length} aria-label="One gate forward" title="One gate forward" className={iconButton}>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="ml-1 text-[13px] tabular-nums text-slate-600 dark:text-slate-400">
                  {cursor} of {steps.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {mode === 'build' && (
                  <select
                    aria-label="Open an example circuit"
                    value=""
                    onChange={(e) => {
                      const p = PRESETS.find((x) => x.id === e.target.value);
                      if (!p) return;
                      edit({ type: 'load', doc: { bits: p.bs, steps: p.seq } });
                      toast(p.note);
                    }}
                    className="ql-focus h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-[13px] font-semibold"
                  >
                    <option value="">Examples</option>
                    {PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                )}
                <button type="button" onClick={() => edit({ type: 'undo' })} disabled={!circuit.past.length} aria-label="Undo" title="Undo (Ctrl+Z)" className={iconButton}>
                  <Undo2 className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => edit({ type: 'redo' })} disabled={!circuit.future.length} aria-label="Redo" title="Redo (Ctrl+Y)" className={iconButton}>
                  <Redo2 className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => edit({ type: 'clear' })} disabled={!steps.length} aria-label="Remove all gates" title="Remove all gates" className={iconButton}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <CircuitEditor
              bits={bits}
              steps={steps}
              cursor={cursor}
              selected={selected}
              isDark={isDark}
              onSelectQubit={setSelected}
              onToggleBit={(q) => edit({ type: 'toggleBit', qubit: q })}
              onAddQubit={() => edit({ type: 'addQubit' })}
              onRemoveQubit={() => edit({ type: 'removeQubit' })}
              onScrub={goTo}
              onRemove={(i) => edit({ type: 'remove', index: i })}
              onMove={(i, by) => edit({ type: 'move', index: i, by })}
              onDropGate={addGate}
            />
            <p aria-live="polite" className={`min-h-10 text-[13px] leading-relaxed ${labMuted}`}>
              {activeStep ? explainStep(activeStep) : `All qubits are at their starting values, |${bits.join('')}⟩.`}
            </p>
          </section>

          <section aria-label="Gates" className={`${labCard} p-4 lg:col-start-1 lg:row-start-1 lg:row-span-2`}>
            <GatePalette
              n={n}
              selected={selected}
              onSelect={setSelected}
              wires={n === 2 ? [control, wires[1], target] : wires}
              onWires={setWires}
              angle={angle}
              onAngle={setAngle}
              onGate={addGate}
            />
          </section>

          <section aria-label="Qubit view" className={`${labCard} min-w-0 p-3 sm:p-4 space-y-3 lg:col-start-2 lg:row-start-2`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {webgl ? (
                <Segmented
                  label="View"
                  value={view}
                  options={[
                    { id: 'bloch', label: 'Bloch spheres' },
                    { id: 'towers', label: '3D bars' },
                    { id: 'circuit', label: '3D circuit' },
                  ]}
                  onChange={setView}
                />
              ) : (
                <h2 className="text-sm font-bold">Bloch spheres</h2>
              )}
              <div className="flex items-center gap-1.5">
                {view === 'bloch' && (
                  <button type="button" aria-pressed={spin} onClick={() => setSpin(!spin)} className={textButton}>
                    {spin ? 'Stop turning' : 'Turn'}
                  </button>
                )}
                {webgl && (
                  <Link
                    to={`/quantum-lab/3d?c=${encodeCircuitParam(bits, steps)}&v=${view}`}
                    aria-label="Open the full-screen 3D view"
                    title="Full-screen 3D view"
                    className={iconButton}
                  >
                    <Maximize2 className="w-4 h-4" />
                  </Link>
                )}
              </div>
            </div>

            {view === 'bloch' || !webgl ? (
              <>
                <div className="flex flex-wrap justify-center gap-1">
                  {reds.map((r, q) => (
                    <BlochCanvas2D
                      key={q}
                      vec={r.vec}
                      isDark={isDark}
                      autoRotate={spin}
                      selected={selected === q}
                      size={n === 1 ? 270 : n === 2 ? 225 : 180}
                      onSelect={() => setSelected(q)}
                      onDropGate={(g) => addGate(g, q)}
                      label={`Qubit ${q}`}
                      sub={
                        r.len < 0.02
                          ? 'No direction of its own'
                          : `θ ${fmt(r.theta, 0)}°, φ ${fmt(r.phi, 0)}°, length ${fmt(r.len, 2)}`
                      }
                    />
                  ))}
                </div>
                <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                  Drag a sphere to look around it. Up is |0⟩, down is |1⟩.
                </p>
              </>
            ) : (
              <Suspense fallback={<div className="grid h-80 place-items-center text-sm">Loading the 3D view…</div>}>
                <QuantumStage3D
                  state={state}
                  reds={reds}
                  conc={conc}
                  steps={steps}
                  cursor={cursor}
                  replaying={false}
                  stageView={view}
                  noiseActive={noise.enabled}
                  isDark={isDark}
                  selected={selected}
                  autoRotate={false}
                  animating={progress.t < 1}
                  resetSignal={0}
                  trailResetKey={0}
                  collapseSignal={0}
                  onSelect={setSelected}
                />
              </Suspense>
            )}
          </section>

          <div className="space-y-4 lg:col-span-2 xl:col-span-1 xl:col-start-3 xl:row-start-1 xl:row-span-2">
            <ResultsPanel
              n={n}
              stateText={formatDirac(outcome.measured ? state : finalState, n)}
              probs={probs}
              counts={outcome.counts}
              measured={outcome.measured}
              conc={conc}
              purity={Math.min(...reds.map((r) => r.purity))}
              noiseOn={noise.enabled}
              onMeasure={measure}
              onClear={clearOutcome}
            />
            <section aria-label="Noise" className={`${labCard} p-4 sm:p-5 space-y-3`}>
              <label className="flex items-center justify-between gap-3 text-sm font-bold cursor-pointer">
                Add noise, like a real device
                <input
                  type="checkbox"
                  checked={noise.enabled}
                  onChange={(e) => setNoise({ ...noise, enabled: e.target.checked })}
                  className="ql-focus h-5 w-5 accent-indigo-600 dark:accent-cyan-400"
                />
              </label>
              {noise.enabled && (
                <>
                  <select
                    aria-label="Kind of noise"
                    value={noise.kind}
                    onChange={(e) => setNoise({ ...noise, kind: e.target.value as NoiseKind })}
                    className="ql-focus h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-[13px] font-semibold"
                  >
                    {NOISE.map((k) => (
                      <option key={k.id} value={k.id}>{k.label}</option>
                    ))}
                  </select>
                  <label className="block space-y-1 text-[13px]">
                    <span>Error after each gate: {Math.round(noise.probability * 100)}%</span>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={Math.round(noise.probability * 100)}
                      onChange={(e) => setNoise({ ...noise, probability: Number(e.target.value) / 100 })}
                      className="ql-focus w-full accent-indigo-600 dark:accent-cyan-400"
                    />
                  </label>
                  <p className={`text-[13px] ${labMuted}`}>{NOISE.find((k) => k.id === noise.kind)?.text}</p>
                </>
              )}
            </section>
          </div>
        </div>

        <section aria-label="Details" className={`${labCard} p-4 sm:p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Details"
              value={tab}
              options={[
                { id: 'state', label: 'State table' },
                { id: 'qubits', label: 'Each qubit' },
                { id: 'qasm', label: 'OpenQASM code' },
              ]}
              onChange={setTab}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => setSaving(saving === 'closed' ? 'open' : 'closed')} aria-expanded={saving !== 'closed'} className={textButton}>
                <Save className="w-4 h-4" /> Save
              </button>
              <button type="button" onClick={share} className={textButton}>
                <Share2 className="w-4 h-4" /> Copy link
              </button>
              <button type="button" onClick={exportJson} className={textButton}>
                <Download className="w-4 h-4" /> Download
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} className={textButton}>
                <Upload className="w-4 h-4" /> Open file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                aria-label="Circuit file"
                className="hidden"
                onChange={(e) => {
                  void importJson(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {saving !== 'closed' && (
            <form onSubmit={save} className="flex flex-wrap items-end gap-2">
              <label className="min-w-0 flex-1 space-y-1 text-[13px] font-semibold sm:max-w-xs">
                <span>Project name</span>
                <input
                  autoFocus
                  value={title}
                  maxLength={120}
                  onChange={(e) => setTitle(e.target.value)}
                  className="ql-focus h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 font-normal"
                />
              </label>
              <button type="submit" disabled={!title.trim() || saving === 'busy'} className="ql-btn ql-btn-primary ql-focus h-10 px-4 text-[13px]">
                {saving === 'busy' ? 'Saving…' : 'Save project'}
              </button>
            </form>
          )}

          {tab === 'state' && (
            <div className="max-h-96 overflow-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                    {['State', 'Amplitude', 'Size', 'Phase', 'Chance'].map((h) => (
                      <th key={h} scope="col" className={`${cell} font-semibold`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {finalState.map((a, i) => (
                    <tr key={i} className={`border-b border-slate-100 dark:border-slate-800 ${mag(a) < 0.0005 ? 'text-slate-400 dark:text-slate-500' : ''}`}>
                      <td className={`${cell} font-bold`}>|{basis(i, n)}⟩</td>
                      <td className={cell}>{fmtC(a)}</td>
                      <td className={cell}>{fmt(mag(a))}</td>
                      <td className={cell}>
                        {mag(a) < 0.0005 ? '–' : (
                          <span className="inline-flex items-center gap-2">
                            <svg width="18" height="18" viewBox="-9 -9 18 18" aria-hidden="true">
                              <circle r="8" fill="none" stroke="currentColor" opacity=".4" />
                              <line x2={8 * Math.cos(Math.atan2(a.im, a.re))} y2={-8 * Math.sin(Math.atan2(a.im, a.re))} stroke="currentColor" strokeWidth="2" />
                            </svg>
                            {fmt(phaseDeg(a), 0)}°
                          </span>
                        )}
                      </td>
                      <td className={cell}>{(probs[i] * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'qubits' && (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                    {['Qubit', 'Chance of 1', '⟨X⟩', '⟨Y⟩', '⟨Z⟩', 'Purity', 'Entropy (bits)'].map((h) => (
                      <th key={h} scope="col" className={`${cell} font-semibold`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {reds.map((r, q) => (
                    <tr key={q} className="border-b border-slate-100 dark:border-slate-800">
                      <td className={`${cell} font-bold`}>q{q}</td>
                      <td className={cell}>{(r.r11 * 100).toFixed(1)}%</td>
                      {r.vec.map((v, i) => <td key={i} className={cell}>{fmt(v)}</td>)}
                      <td className={cell}>{fmt(r.purity)}</td>
                      <td className={cell}>{fmt(r.entropy)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className={`pt-3 text-[13px] ${labMuted}`}>
                Purity is 1 when a qubit has a definite state of its own, and 0.5 when it has none.
              </p>
            </div>
          )}

          {tab === 'qasm' && (
            <div className="space-y-3">
              <p className={`text-[13px] ${labMuted}`}>Use this code to run the same circuit in Qiskit or on a real quantum computer.</p>
              <pre className="max-h-80 overflow-auto rounded-xl bg-slate-900 p-4 font-mono text-[13px] leading-relaxed text-slate-100">{toOpenQasm(n, bits, steps)}</pre>
              <button type="button" onClick={() => void copy(toOpenQasm(n, bits, steps), 'Code copied.')} className={textButton}>
                <Copy className="w-4 h-4" /> Copy code
              </button>
            </div>
          )}
        </section>
      </div>
    </LabPage>
  );
}

export default QuantumLab;
