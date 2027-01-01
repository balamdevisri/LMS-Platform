import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { BlochCanvas2D } from '@/components/quantum/BlochCanvas2D';
import { gateColor } from '@/components/quantum/gateStyles';
import { LabHeader, LabPage, labCard, labMuted, ProbabilityBars, Segmented } from '@/components/quantum/LabUI';
import { useTheme } from '@/contexts/ThemeContext';
import { makeStep } from '@/quantum/circuitModel';
import { basis, fmtC } from '@/quantum/complex';
import { applyStep, formatDirac, initialState, probabilities, reducedDensity, replaySteps, sampleShots } from '@/quantum/engine';
import { GATES, gateSymbol, rotGate } from '@/quantum/gates';
import { LESSONS, PRESETS } from '@/quantum/presets';
import { markDone, useLabProgress } from '@/quantum/progress';
import { PathList } from '@/components/quantum/LabLinks';

const STUDIO = '/quantum-lab/quantum/circuit-studio';

const useVisited = (topic: string) => useEffect(() => markDone('topics', topic), [topic]);

const useIsDark = () => useTheme().resolvedTheme === 'dark';

const NextStep: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <Link to={to} className="ql-btn ql-btn-primary ql-focus h-11 w-fit px-5 text-sm">
    {children} <ArrowRight className="w-4 h-4" />
  </Link>
);

export const QuantumHubPage: React.FC = () => (
  <LabPage>
    <SEOHead title="Quantum Technology Lab | KaizenQ" description="Explore qubits, gates, Bloch spheres, circuits, algorithms, and measurement." />
    <LabHeader title="Quantum Lab" intro="Six parts that build on each other. If you are new, go in order. If not, start anywhere." />
    <PathList />
  </LabPage>
);

/* ---------- Fundamentals ---------- */

const Topic: React.FC<{ title: string; text: React.ReactNode; children: React.ReactNode }> = ({ title, text, children }) => (
  <section className={`${labCard} grid gap-6 p-5 sm:p-7 md:grid-cols-2`}>
    <div className="space-y-3">
      <h2 className="font-heading text-xl font-bold">{title}</h2>
      <div className={`space-y-3 text-[15px] leading-relaxed ${labMuted}`}>{text}</div>
    </div>
    <div className="space-y-4 self-center rounded-xl bg-slate-50 dark:bg-slate-900/70 p-4 sm:p-5">{children}</div>
  </section>
);

const SuperpositionDemo: React.FC = () => {
  const [p1, setP1] = useState(50);
  return (
    <>
      <p className="font-mono text-sm">
        |ψ⟩ = {Math.sqrt(1 - p1 / 100).toFixed(2)}|0⟩ + {Math.sqrt(p1 / 100).toFixed(2)}|1⟩
      </p>
      <input aria-label="Chance of measuring 1" type="range" min={0} max={100} value={p1} onChange={(e) => setP1(Number(e.target.value))} className="ql-focus w-full accent-indigo-600 dark:accent-cyan-400" />
      <ProbabilityBars labels={['0', '1']} probs={[1 - p1 / 100, p1 / 100]} />
    </>
  );
};

const PhaseDemo: React.FC = () => {
  const [flip, setFlip] = useState(false);
  const before = flip ? [makeStep('H', [0]), makeStep('Z', [0])] : [makeStep('H', [0])];
  const middle = probabilities(replaySteps([0], before));
  const end = probabilities(replaySteps([0], [...before, makeStep('H', [0])]));
  return (
    <>
      <label className="flex items-center gap-3 text-sm font-semibold cursor-pointer">
        <input type="checkbox" checked={flip} onChange={(e) => setFlip(e.target.checked)} className="ql-focus h-5 w-5 accent-indigo-600 dark:accent-cyan-400" />
        Put a Z gate between the two H gates
      </label>
      <div className="space-y-2">
        <p className="text-sm font-semibold">{flip ? 'After H, Z' : 'After H'}</p>
        <ProbabilityBars labels={['0', '1']} probs={middle} />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">{flip ? 'After H, Z, H' : 'After H, H'}</p>
        <ProbabilityBars labels={['0', '1']} probs={end} />
      </div>
    </>
  );
};

const EntangleDemo: React.FC = () => {
  const [entangled, setEntangled] = useState(true);
  const [pairs, setPairs] = useState<string[]>([]);
  const probs = entangled ? [0.5, 0, 0, 0.5] : [0.25, 0.25, 0.25, 0.25];
  const same = pairs.filter((p) => p[0] === p[1]).length;
  return (
    <>
      <Segmented
        label="Kind of pair"
        value={entangled ? 'yes' : 'no'}
        options={[{ id: 'yes', label: 'Entangled pair' }, { id: 'no', label: 'Separate qubits' }]}
        onChange={(v) => {
          setEntangled(v === 'yes');
          setPairs([]);
        }}
      />
      <div className="flex min-h-28 flex-wrap content-start gap-1.5" aria-live="polite">
        {pairs.map((p, i) => (
          <span
            key={i}
            className={`h-fit rounded-md px-2 py-1 font-mono text-[13px] font-bold ${
              p[0] === p[1]
                ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200'
                : 'bg-rose-100 text-rose-900 dark:bg-rose-900/60 dark:text-rose-200'
            }`}
          >
            {p}
          </span>
        ))}
        {!pairs.length && <span className={`text-sm ${labMuted}`}>Each result shows both qubits, for example 00.</span>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <button type="button" onClick={() => setPairs(Array.from({ length: 20 }, () => sampleShots(probs, 2, 1).last))} className="ql-btn ql-btn-primary ql-focus h-10 px-4">
          Measure 20 pairs
        </button>
        {pairs.length > 0 && <span className="font-semibold">{same} of 20 agree</span>}
      </div>
    </>
  );
};

const MeasureDemo: React.FC = () => {
  const [counts, setCounts] = useState<Record<string, number>>({});
  return (
    <>
      <ProbabilityBars labels={['0', '1']} probs={[0.75, 0.25]} counts={counts} />
      <div className="flex flex-wrap gap-2 text-sm">
        {[1, 10, 1000].map((s) => (
          <button key={s} type="button" onClick={() => setCounts(sampleShots([0.75, 0.25], 1, s).counts)} className="ql-btn ql-btn-surface ql-focus h-10 px-3">
            {s.toLocaleString('en-IN')} {s === 1 ? 'shot' : 'shots'}
          </button>
        ))}
      </div>
    </>
  );
};

const QUIZ = [
  { q: 'A qubit is 0.6|0⟩ + 0.8|1⟩. What is the chance of measuring 1?', options: ['80%', '64%', '36%'], answer: 1, why: 'Square the amplitude: 0.8 × 0.8 = 0.64.' },
  { q: 'You apply Z to a qubit in equal superposition and measure it at once. What changes?', options: ['It becomes 1', 'The odds become 25/75', 'Nothing you can see'], answer: 2, why: 'Z changes only the sign. You need another gate, such as H, to make that visible.' },
  { q: 'Two qubits are in the Bell state (|00⟩ + |11⟩)/√2. The first one gives 1. What does the second give?', options: ['Always 1', 'Always 0', '0 or 1 at random'], answer: 0, why: 'Only 00 and 11 are possible, so the results always agree.' },
  { q: 'After you measure a qubit and get 0, you measure it again. What do you get?', options: ['0 or 1 at random', 'Always 0', 'Always 1'], answer: 1, why: 'The first measurement collapsed the state to |0⟩.' },
];

const Quiz: React.FC = () => {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const score = QUIZ.filter((x, i) => picked[i] === x.answer).length;
  const finished = Object.keys(picked).length === QUIZ.length;
  return (
    <section className={`${labCard} space-y-6 p-5 sm:p-7`}>
      <h2 className="font-heading text-xl font-bold">Check yourself</h2>
      {QUIZ.map((item, i) => {
        const choice = picked[i];
        return (
          <fieldset key={item.q} className="space-y-2.5">
            <legend className="mb-2.5 font-semibold">{i + 1}. {item.q}</legend>
            <div className="flex flex-wrap gap-2">
              {item.options.map((o, k) => {
                const shown = choice !== undefined;
                const tone = shown && k === item.answer
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'
                  : shown && k === choice
                    ? 'border-rose-600 bg-rose-50 text-rose-900 dark:bg-rose-950 dark:text-rose-200'
                    : 'border-slate-300 dark:border-slate-700';
                return (
                  <button
                    key={o}
                    type="button"
                    disabled={shown}
                    onClick={() => setPicked({ ...picked, [i]: k })}
                    className={`ql-focus min-h-10 rounded-lg border px-4 text-sm font-semibold ${tone} ${shown ? '' : 'cursor-pointer hover:border-indigo-500 dark:hover:border-cyan-400'}`}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
            {choice !== undefined && (
              <p role="status" className={`text-sm ${labMuted}`}>
                <strong>{choice === item.answer ? 'Correct.' : 'Not quite.'}</strong> {item.why}
              </p>
            )}
          </fieldset>
        );
      })}
      {finished && (
        <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 dark:border-slate-800 pt-5">
          <p className="font-semibold">You got {score} of {QUIZ.length}.</p>
          <button type="button" onClick={() => setPicked({})} className="ql-btn ql-btn-surface ql-focus h-10 px-4 text-sm">Try again</button>
        </div>
      )}
    </section>
  );
};

export const QuantumFundamentalsPage: React.FC = () => {
  useVisited('fundamentals');
  return (
    <LabPage>
      <SEOHead title="Quantum Fundamentals | KaizenQ" description="Learn superposition, phase, interference, entanglement, and measurement." />
      <LabHeader title="Quantum fundamentals" intro="Four ideas explain almost everything a quantum computer does. Try each one on the right as you read." />
      <Topic
        title="1. Superposition"
        text={<>
          <p>An ordinary bit is 0 or 1. A qubit can be a blend of both, written α|0⟩ + β|1⟩. The numbers α and β are called amplitudes.</p>
          <p>Square the size of an amplitude to get the chance of that result. The two chances always add up to 100%.</p>
        </>}
      >
        <SuperpositionDemo />
      </Topic>
      <Topic
        title="2. Phase and interference"
        text={<>
          <p>An amplitude can also be negative, or point in any direction, like the hand of a clock. That direction is the phase. Measuring right away does not show it.</p>
          <p>But when two paths meet again, equal signs add up and opposite signs cancel. This is interference. Tick the box: the middle bars stay the same, and the final answer flips.</p>
        </>}
      >
        <PhaseDemo />
      </Topic>
      <Topic
        title="3. Entanglement"
        text={<>
          <p>Two qubits can share one state that cannot be split into two separate ones. In the Bell state (|00⟩ + |11⟩)/√2, each qubit alone is a coin toss, yet the two always agree.</p>
          <p>This cannot be used to send a message faster than light: each person still sees only random results until they compare notes.</p>
        </>}
      >
        <EntangleDemo />
      </Topic>
      <Topic
        title="4. Measurement"
        text={<>
          <p>Measuring gives one ordinary result and collapses the qubit to it. The superposition is gone.</p>
          <p>So one run tells you little. Programs repeat the same circuit many times, called shots, and count the results. This qubit has a 75% chance of 0.</p>
        </>}
      >
        <MeasureDemo />
      </Topic>
      <Quiz />
      <NextStep to="/quantum-lab/quantum/qubits">Next: qubits and the Bloch sphere</NextStep>
    </LabPage>
  );
};

/* ---------- Qubits ---------- */

const ANGLES: Array<[string, number, number]> = [
  ['0', 0, 0], ['1', 180, 0], ['+', 90, 0], ['−', 90, 180], ['+i', 90, 90], ['−i', 90, 270],
];

export const QuantumQubitsPage: React.FC = () => {
  useVisited('qubits');
  const isDark = useIsDark();
  const [theta, setTheta] = useState(60);
  const [phi, setPhi] = useState(45);
  const th = (theta * Math.PI) / 180;
  const ph = (phi * Math.PI) / 180;
  const vec: [number, number, number] = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
  const atPole = theta === 0 || theta === 180;

  const slider = (label: string, help: string, value: number, max: number, set: (v: number) => void) => (
    <label className="block space-y-1.5">
      <span className="flex justify-between font-semibold">
        <span>{label}</span>
        <span className="font-mono tabular-nums">{value}°</span>
      </span>
      <input type="range" min={0} max={max} step={5} value={value} onChange={(e) => set(Number(e.target.value))} className="ql-focus w-full accent-indigo-600 dark:accent-cyan-400" />
      <span className={`block text-sm ${labMuted}`}>{help}</span>
    </label>
  );

  return (
    <LabPage>
      <SEOHead title="Qubits & Bloch Sphere | KaizenQ" description="Interactive Bloch sphere state explorer with live theta and phi sliders." />
      <LabHeader title="Qubits and the Bloch sphere" intro="Every state of a single qubit is a point on this sphere. |0⟩ is at the top and |1⟩ is at the bottom. Gates turn the arrow." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${labCard} grid place-items-center p-4`}>
          <BlochCanvas2D
            vec={vec}
            isDark={isDark}
            autoRotate={false}
            size={360}
            label="Drag to look around"
            sub={`x ${vec[0].toFixed(2)}, y ${vec[1].toFixed(2)}, z ${vec[2].toFixed(2)}`}
          />
        </div>
        <div className={`${labCard} space-y-6 p-5 sm:p-7`}>
          <div className="space-y-2">
            <h2 className="font-bold">Six states worth knowing</h2>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {ANGLES.map(([name, t, p]) => {
                const on = theta === t && (phi === p || t % 180 === 0);
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => { setTheta(t); setPhi(p); }}
                    className={`ql-btn ql-focus h-10 font-mono text-sm ${on ? 'ql-btn-primary' : 'ql-btn-surface'}`}
                  >
                    |{name}⟩
                  </button>
                );
              })}
            </div>
          </div>
          {slider('Angle from the top, θ', 'Sets the odds. At 90° they are 50/50.', theta, 180, setTheta)}
          {slider('Phase, φ', atPole ? 'At the top or bottom there is nothing to turn, so the phase has no effect.' : 'Turns the arrow around the sphere. The odds do not change.', phi, 355, setPhi)}
          <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-5">
            <p className="font-mono text-sm">
              |ψ⟩ = {Math.cos(th / 2).toFixed(2)}|0⟩ + {Math.sin(th / 2).toFixed(2)}
              {phi !== 0 && !atPole && <>e<sup>i{phi}°</sup></>}|1⟩
            </p>
            <ProbabilityBars labels={['0', '1']} probs={[Math.cos(th / 2) ** 2, Math.sin(th / 2) ** 2]} />
          </div>
        </div>
      </div>
      <NextStep to="/quantum-lab/quantum/gates">Next: gates</NextStep>
    </LabPage>
  );
};

/* ---------- Gates ---------- */

const INPUTS = {
  '0': [], '1': ['X'], '+': ['H'], '−': ['X', 'H'], '+i': ['H', 'S'], '−i': ['H', 'Sdg'],
} as const;
type InputName = keyof typeof INPUTS;

const TRUTH: Record<string, { name: string; text: string; use: string; qubits: number }> = {
  CNOT: { name: 'Controlled NOT', qubits: 2, text: 'Flips the second qubit when the first is 1.', use: 'The standard way to create entanglement.' },
  CZ: { name: 'Controlled Z', qubits: 2, text: 'Changes the sign when both qubits are 1.', use: 'Marks the answer in Grover search. It does not matter which qubit is the control.' },
  SWAP: { name: 'Swap', qubits: 2, text: 'Exchanges the two qubits.', use: 'Moves data between qubits that are not connected on a chip.' },
  CCX: { name: 'Toffoli', qubits: 3, text: 'Flips the third qubit when the first two are both 1.', use: 'It computes AND, so any ordinary logic can run on a quantum computer.' },
};

const GATE_USE: Record<string, string> = {
  H: 'Nearly every algorithm starts with H. Applying it twice brings the qubit back.',
  X: 'The quantum NOT gate. Use it to set a qubit to 1.',
  Y: 'Does what X and Z do together, apart from an overall phase nobody can measure.',
  Z: 'Leaves the odds alone and changes the sign of |1⟩. Put H on both sides and it becomes X.',
  S: 'Two S gates make a Z.',
  T: 'Two T gates make an S. With H and CNOT, T is enough to build any circuit.',
  Sdg: 'The reverse of S.',
  Tdg: 'The reverse of T.',
  Rx: 'Turns by any angle you choose. At 180° it acts like X.',
  Ry: 'Changes the odds without adding a complex phase, which is handy for loading data.',
  Rz: 'Turns the phase by any angle. At 180° it acts like Z.',
};

export const QuantumGatesPage: React.FC = () => {
  useVisited('gates');
  const isDark = useIsDark();
  const [gate, setGate] = useState('H');
  const [input, setInput] = useState<InputName>('0');
  const [deg, setDeg] = useState(90);
  const multi = TRUTH[gate];
  const rotation = gate.length === 2 && gate[0] === 'R';
  const def = rotation ? rotGate(gate, deg) : GATES[gate];

  const before = useMemo(() => replaySteps([0], INPUTS[input].map((g) => makeStep(g, [0]))), [input]);
  const after = multi ? before : applyStep(before, makeStep(gate, [0], deg), 1);

  const pick = (g: string) => (
    <button
      key={g}
      type="button"
      aria-pressed={gate === g}
      onClick={() => setGate(g)}
      style={{ background: gateColor(g) }}
      className={`ql-focus h-11 rounded-lg text-sm font-bold text-white cursor-pointer transition-opacity ${
        gate === g ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-[#0b1124]' : 'opacity-75 hover:opacity-100'
      }`}
    >
      {gateSymbol(g)}
    </button>
  );

  return (
    <LabPage>
      <SEOHead title="Quantum Gate Explorer | KaizenQ" description="Unitary matrix definitions and live input-to-output action for quantum gates." />
      <LabHeader title="Gates" intro="A gate turns the state of a qubit. Choose one, choose a starting state, and compare before with after." />
      <div className="grid items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className={`${labCard} space-y-4 p-5`}>
          <h2 className="text-sm font-bold">One qubit</h2>
          <div className="grid grid-cols-4 gap-2.5">{Object.keys(GATES).map(pick)}</div>
          <h2 className="text-sm font-bold">Rotations</h2>
          <div className="grid grid-cols-3 gap-2.5">{['Rx', 'Ry', 'Rz'].map(pick)}</div>
          <h2 className="text-sm font-bold">Several qubits</h2>
          <div className="grid grid-cols-2 gap-2.5">{Object.keys(TRUTH).map(pick)}</div>
        </div>

        <div className={`${labCard} space-y-6 p-5 sm:p-7`}>
          <div className="space-y-2">
            <h2 className="font-heading text-2xl font-bold">{multi ? multi.name : def.name}</h2>
            <p className={`leading-relaxed ${labMuted}`}>
              {multi ? `${multi.text} ${multi.use}` : `${def.desc} ${GATE_USE[gate]}`}
            </p>
          </div>

          {multi ? (
            <div className="overflow-x-auto">
              <table className="text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-left">
                    <th scope="col" className="py-2 pr-12 font-semibold">Before</th>
                    <th scope="col" className="py-2 pr-12 font-semibold">After</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {Array.from({ length: 1 << multi.qubits }, (_, i) => {
                    const from = basis(i, multi.qubits);
                    const out = applyStep(
                      initialState(from.split('').map(Number)),
                      makeStep(gate, Array.from({ length: multi.qubits }, (_, q) => q)),
                      multi.qubits
                    );
                    const k = out.findIndex((a) => Math.hypot(a.re, a.im) > 0.5);
                    const to = `${out[k].re < 0 ? '−' : ''}|${basis(k, multi.qubits)}⟩`;
                    const changed = to !== `|${from}⟩`;
                    return (
                      <tr key={from} className={`border-b border-slate-100 dark:border-slate-800 ${changed ? 'font-bold text-amber-800 dark:text-amber-300' : ''}`}>
                        <td className="py-2 pr-12">|{from}⟩</td>
                        <td className="py-2 pr-12">{to}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-5">
                <div className="space-y-2">
                  <p className="text-sm font-semibold">Starting state</p>
                  <Segmented label="Starting state" value={input} options={(Object.keys(INPUTS) as InputName[]).map((id) => ({ id, label: `|${id}⟩` }))} onChange={setInput} />
                </div>
                {rotation && (
                  <label className="min-w-52 flex-1 space-y-2 text-sm font-semibold">
                    <span>Angle: {deg}°</span>
                    <input type="range" min={-180} max={180} step={5} value={deg} onChange={(e) => setDeg(Number(e.target.value))} className="ql-focus block w-full accent-purple-700 dark:accent-purple-400" />
                  </label>
                )}
              </div>
              <div className="grid items-center gap-2 sm:grid-cols-2">
                <div className="grid place-items-center">
                  <BlochCanvas2D vec={reducedDensity(before, 0, 1).vec} isDark={isDark} autoRotate={false} size={230} label="Before" sub={formatDirac(before, 1)} />
                </div>
                <div className="grid place-items-center">
                  <BlochCanvas2D vec={reducedDensity(after, 0, 1).vec} isDark={isDark} autoRotate={false} size={230} label="After" sub={formatDirac(after, 1)} />
                </div>
              </div>
              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-5">
                <p className="text-sm font-semibold">Matrix</p>
                <div className="inline-grid grid-cols-2 gap-x-8 gap-y-2 border-x-2 border-slate-400 px-4 py-1 text-center font-mono">
                  {def.m.flat().map((v, i) => <span key={i}>{fmtC(v)}</span>)}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      <NextStep to={STUDIO}>Next: build a circuit</NextStep>
    </LabPage>
  );
};

/* ---------- Algorithms ---------- */

type Photon = { bit: number; alice: 'Z' | 'X'; bob: 'Z' | 'X'; got: number };
const coin = () => (Math.random() < 0.5 ? 0 : 1);
const randomBasis = (): 'Z' | 'X' => (coin() ? 'Z' : 'X');

function sendPhoton(eve: boolean): Photon {
  const bit = coin();
  const alice = randomBasis();
  const bob = randomBasis();
  let carried = bit;
  let prepared = alice;
  if (eve) {
    const eveBasis = randomBasis();
    if (eveBasis !== alice) carried = coin();
    prepared = eveBasis;
  }
  return { bit, alice, bob, got: bob === prepared ? carried : coin() };
}

const KeyExchange: React.FC = () => {
  const [eve, setEve] = useState(false);
  const [photons, setPhotons] = useState<Photon[]>([]);
  const kept = photons.filter((p) => p.alice === p.bob);
  const errors = kept.filter((p) => p.bit !== p.got).length;
  const rate = kept.length ? (errors / kept.length) * 100 : 0;
  return (
    <section className={`${labCard} space-y-5 p-5 sm:p-7`}>
      <div className="max-w-3xl space-y-2">
        <h2 className="font-heading text-xl font-bold">BB84: a key nobody can copy unnoticed</h2>
        <p className={`leading-relaxed ${labMuted}`}>
          Alice sends random bits as photons, each in one of two bases, Z or X. Bob measures each in a basis he picks at
          random. They then compare bases and keep only the bits where the bases match. If Eve measures the photons on the
          way, she often picks the wrong basis and leaves errors behind, in about 25% of the kept bits.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2 font-semibold cursor-pointer">
          <input type="checkbox" checked={eve} onChange={(e) => { setEve(e.target.checked); setPhotons([]); }} className="ql-focus h-5 w-5 accent-rose-600" />
          Eve is listening
        </label>
        <button type="button" onClick={() => setPhotons(Array.from({ length: 400 }, () => sendPhoton(eve)))} className="ql-btn ql-btn-primary ql-focus h-10 px-4">
          Send 400 photons
        </button>
      </div>
      {photons.length > 0 && (
        <div className="space-y-4" aria-live="polite">
          <p className={`font-semibold ${rate > 11 ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-800 dark:text-emerald-300'}`}>
            {kept.length} bits kept, {errors} wrong ({rate.toFixed(1)}%).{' '}
            {rate > 11 ? 'Too many errors: someone is listening, so the key is thrown away.' : 'The key is safe to use.'}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className={`pb-2 text-left ${labMuted}`}>First 12 photons</caption>
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-left">
                  {['Alice’s bit', 'Alice’s basis', 'Bob’s basis', 'Bob’s bit', 'Result'].map((h) => (
                    <th key={h} scope="col" className="whitespace-nowrap py-2 pr-4 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="font-mono">
                {photons.slice(0, 12).map((p, i) => {
                  const keep = p.alice === p.bob;
                  const wrong = keep && p.bit !== p.got;
                  return (
                    <tr key={i} className={`border-b border-slate-100 dark:border-slate-800 ${keep ? '' : 'text-slate-500 dark:text-slate-400'}`}>
                      <td className="py-1.5 pr-4">{p.bit}</td>
                      <td className="py-1.5 pr-4">{p.alice}</td>
                      <td className="py-1.5 pr-4">{p.bob}</td>
                      <td className="py-1.5 pr-4">{p.got}</td>
                      <td className={`py-1.5 font-sans ${wrong ? 'font-bold text-rose-700 dark:text-rose-300' : keep ? 'font-bold text-emerald-800 dark:text-emerald-300' : ''}`}>
                        {wrong ? 'Error' : keep ? 'Keep' : 'Discard'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};

export const QuantumAlgorithmsPage: React.FC = () => {
  useVisited('algorithms');
  const { lessons } = useLabProgress();
  return (
    <LabPage>
      <SEOHead title="Quantum Algorithms & QKD | KaizenQ" description="Interactive walkthroughs for Deutsch–Jozsa, Grover Search, Teleportation, and BB84 QKD." />
      <LabHeader title="Algorithms" intro="Each lesson opens in Circuit Studio and adds one gate at a time, with a short reason for every step." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LESSONS.map((l) => (
          <Link key={l.id} to={`${STUDIO}?lesson=${l.id}`} className={`${labCard} ql-focus group flex flex-col gap-3 p-5 transition-colors hover:border-indigo-500 dark:hover:border-cyan-400`}>
            <h2 className="font-heading text-lg font-bold leading-snug">{l.title}</h2>
            <p className={`flex-1 text-sm leading-relaxed ${labMuted}`}>{l.subtitle}</p>
            <span className="flex items-center justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">{l.qubits} qubits, {l.steps.length} steps</span>
              {lessons.includes(l.id) ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="w-4 h-4" /> Done</span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-cyan-300">Start <ArrowRight className="w-4 h-4" /></span>
              )}
            </span>
          </Link>
        ))}
      </div>
      <KeyExchange />
      <NextStep to="/quantum-lab/quantum/measurement">Next: measurement</NextStep>
    </LabPage>
  );
};

/* ---------- Measurement ---------- */

export const QuantumMeasurementPage: React.FC = () => {
  useVisited('measurement');
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [inX, setInX] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  const n = preset.bs.length;
  const probs = useMemo(
    () => probabilities(replaySteps(preset.bs, inX ? [...preset.seq, ...preset.bs.map((_, q) => makeStep('H', [q]))] : preset.seq)),
    [preset, inX]
  );
  const labels = probs.map((_, i) => basis(i, n));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const gap = total ? 0.5 * labels.reduce((sum, b, i) => sum + Math.abs((counts[b] ?? 0) / total - probs[i]), 0) : 0;

  return (
    <LabPage>
      <SEOHead title="Measurement & Probability | KaizenQ" description="Born rule sampling, shot histograms, and total variation distance." />
      <LabHeader title="Measurement" intro="One run gives one random result. Repeat the circuit and the pattern appears. Add shots and watch the bars settle on the prediction." />
      <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className={`${labCard} space-y-6 p-5`}>
          <label className="block space-y-2 text-sm font-semibold">
            <span>Circuit</span>
            <select value={presetId} onChange={(e) => { setPresetId(e.target.value); setCounts({}); }} className="ql-focus h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2">
              {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
          <p className={`text-sm leading-relaxed ${labMuted}`}>{preset.note}</p>
          <div className="space-y-2">
            <p className="text-sm font-semibold">Measure along</p>
            <Segmented label="Measurement basis" value={inX ? 'x' : 'z'} options={[{ id: 'z', label: 'Z axis' }, { id: 'x', label: 'X axis' }]} onChange={(v) => { setInX(v === 'x'); setCounts({}); }} />
            <p className={`text-sm leading-relaxed ${labMuted}`}>
              {inX
                ? 'An H on every qubit before measuring asks a different question: |+⟩ or |−⟩? 0 stands for |+⟩ and 1 for |−⟩.'
                : 'The usual question: |0⟩ or |1⟩?'}
            </p>
          </div>
        </div>
        <div className={`${labCard} space-y-6 p-5 sm:p-7`}>
          <ProbabilityBars labels={labels} probs={probs} counts={counts} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {[1, 10, 100, 1000, 10000].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  const more = sampleShots(probs, n, s).counts;
                  setCounts((old) => {
                    const next = { ...old };
                    for (const [k, v] of Object.entries(more)) next[k] = (next[k] ?? 0) + v;
                    return next;
                  });
                }}
                className="ql-btn ql-btn-surface ql-focus h-10 px-3"
              >
                + {s.toLocaleString('en-IN')}
              </button>
            ))}
            <button type="button" onClick={() => setCounts({})} disabled={!total} className="ql-btn ql-btn-surface ql-focus h-10 px-3">Clear</button>
          </div>
          <p aria-live="polite" className={`text-sm leading-relaxed ${labMuted}`}>
            {total
              ? `After ${total.toLocaleString('en-IN')} shots, the results differ from the prediction by ${(gap * 100).toFixed(1)}%. To halve this gap you need about four times as many shots.`
              : 'The bars show the prediction. Add shots to compare it with measured results.'}
          </p>
        </div>
      </div>
      <NextStep to="/quantum-lab/challenges">Next: try the challenges</NextStep>
    </LabPage>
  );
};
