import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Atom, BarChart3, BookOpen, Compass, GitBranch, Sliders, Sparkles } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { BlochCanvas2D } from '@/components/quantum/BlochCanvas2D';
import { useTheme } from '@/contexts/ThemeContext';
import { fmtC } from '@/quantum/complex';
import { applyStep, initialState, probabilities, reducedDensity, replaySteps, sampleShots } from '@/quantum/engine';
import { GATES } from '@/quantum/gates';
import { LESSONS, PRESETS } from '@/quantum/presets';
import { encodeCircuitParam } from '@/quantum/share';

const QUANTUM_CARDS = [
  { to: '/quantum-lab/quantum/fundamentals', title: 'Fundamentals', desc: 'Superposition, interference, entanglement, and Dirac notation.', icon: BookOpen },
  { to: '/quantum-lab/quantum/qubits', title: 'Qubits & Bloch Sphere', desc: 'Inspect single-qubit states, θ/φ angles, and purity interactively.', icon: Compass },
  { to: '/quantum-lab/quantum/gates', title: 'Gate Explorer', desc: 'Inspect exact 2×2 unitary matrices and rotation axes for H, X, Y, Z, S, T.', icon: Sliders },
  { to: '/quantum-lab/quantum/circuit-studio', title: 'Circuit Studio', desc: 'Build 1–5 qubit circuits with drag-drop, 3D Bloch, and OpenQASM 2.0.', icon: Sparkles },
  { to: '/quantum-lab/quantum/algorithms', title: 'Algorithms', desc: 'Step through Deutsch–Jozsa, Grover Search, and Quantum Teleportation.', icon: GitBranch },
  { to: '/quantum-lab/quantum/measurement', title: 'Measurement', desc: 'Explore Born probabilities and non-destructive Monte Carlo shot sampling.', icon: BarChart3 },
];

export const QuantumHubPage: React.FC = () => (
  <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <SEOHead title="Quantum Technology Lab | KaizenQ" description="Explore qubits, gates, 3D Bloch spheres, circuits, algorithms, and measurement." />
    <header className="space-y-2 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
      <div className="inline-flex items-center gap-1.5 text-xs font-mono text-indigo-600 dark:text-cyan-400">
        <Atom className="w-4 h-4" /> Quantum Technology Track
      </div>
      <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
        Quantum Technology Hub
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
        Move from foundational quantum states to live 1–5 qubit circuit simulation and algorithm walkthroughs.
      </p>
    </header>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {QUANTUM_CARDS.map((card) => {
        const Icon = card.icon;
        return (
          <Link
            key={card.to}
            to={card.to}
            className="ql-focus group p-5 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/40 hover:border-indigo-400 dark:hover:border-cyan-400 transition-colors space-y-2"
          >
            <Icon className="w-5 h-5 text-indigo-600 dark:text-cyan-400" />
            <h2 className="font-heading text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              {card.title}
              <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:translate-x-0.5 transition-transform" />
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">{card.desc}</p>
          </Link>
        );
      })}
    </div>
  </div>
);

export const QuantumFundamentalsPage: React.FC = () => (
  <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6 max-w-4xl">
    <SEOHead title="Quantum Fundamentals | KaizenQ" description="Learn superposition, phase, interference, entanglement, and measurement." />
    <header className="space-y-1 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
      <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">Quantum Fundamentals</h1>
      <p className="text-sm text-slate-600 dark:text-slate-300">Core concepts powering every KaizenQ quantum simulation.</p>
    </header>
    <div className="space-y-5">
      {[
        { title: '1. Qubits & Superposition', body: 'A classical bit is strictly 0 or 1. A qubit exists in a normalized complex linear combination |ψ⟩ = α|0⟩ + β|1⟩ with |α|² + |β|² = 1.' },
        { title: '2. Relative Phase & Interference', body: 'Complex amplitudes carry both magnitude and phase. Gates like Z, S, and T shift phase without changing probabilities until combined with Hadamard (H) for interference.' },
        { title: '3. Entanglement & Non-Separability', body: 'Applying H on q0 followed by CNOT q0→q1 creates the Bell state (|00⟩+|11⟩)/√2. Each individual qubit appears maximally mixed (purity 0.5) even though the pair is pure.' },
        { title: '4. Born Rule Measurement', body: 'Measuring |ψ⟩ collapses the state to basis state |i⟩ with probability P(i) = |αᵢ|². Repeat experiments with 100 or 1000 shots to recover the distribution.' },
      ].map((item) => (
        <article key={item.title} className="pb-4 border-b border-slate-200/50 dark:border-slate-800/60 space-y-1.5">
          <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">{item.title}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.body}</p>
        </article>
      ))}
    </div>
    <Link to="/quantum-lab/quantum/circuit-studio" className="ql-btn ql-btn-primary ql-focus px-4 py-2 text-xs">
      Practice in Circuit Studio <ArrowRight className="w-3.5 h-3.5" />
    </Link>
  </div>
);

export const QuantumQubitsPage: React.FC = () => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const [theta, setTheta] = useState(90);
  const [phi, setPhi] = useState(0);

  const presetAngles: Record<'0' | '1' | '+' | '−' | '+i' | '−i', [number, number]> = {
    '0': [0, 0],
    '1': [180, 0],
    '+': [90, 0],
    '−': [90, 180],
    '+i': [90, 90],
    '−i': [90, 270],
  };

  const thRad = (theta * Math.PI) / 180;
  const phRad = (phi * Math.PI) / 180;
  const vec: [number, number, number] = [
    Math.sin(thRad) * Math.cos(phRad),
    Math.sin(thRad) * Math.sin(phRad),
    Math.cos(thRad),
  ];
  const p0 = Math.cos(thRad / 2) ** 2;
  const p1 = Math.sin(thRad / 2) ** 2;

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <SEOHead title="Qubits & Bloch Sphere | KaizenQ" description="Interactive Bloch sphere state explorer with live theta and phi sliders." />
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">Qubits &amp; Bloch Sphere</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">Dial θ and φ continuously or jump to canonical states.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(presetAngles) as Array<keyof typeof presetAngles>).map((k) => {
            const [pt, pp] = presetAngles[k];
            const active = theta === pt && phi === pp;
            return (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setTheta(pt);
                  setPhi(pp);
                }}
                className={`ql-btn ql-focus px-3 py-1.5 text-xs font-mono ${
                  active ? 'ql-btn-primary' : 'ql-btn-surface'
                }`}
              >
                |{k}⟩
              </button>
            );
          })}
        </div>
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <div className="flex flex-col items-center">
          <BlochCanvas2D
            vec={vec}
            isDark={isDark}
            autoRotate={false}
            selected
            label={`θ = ${theta}° • φ = ${phi}°`}
            sub={`⟨X⟩=${vec[0].toFixed(2)} • ⟨Y⟩=${vec[1].toFixed(2)} • ⟨Z⟩=${vec[2].toFixed(2)}`}
          />
        </div>
        <div className="space-y-5 max-w-md">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono">
              <span>Polar Angle θ</span>
              <span>{theta}°</span>
            </div>
            <input
              aria-label="Polar angle theta"
              type="range"
              min={0}
              max={180}
              step={5}
              value={theta}
              onChange={(e) => setTheta(+e.target.value)}
              className="ql-focus w-full accent-indigo-600 dark:accent-cyan-400"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono">
              <span>Azimuthal Phase φ</span>
              <span>{phi}°</span>
            </div>
            <input
              aria-label="Azimuthal phase phi"
              type="range"
              min={0}
              max={360}
              step={15}
              value={phi}
              onChange={(e) => setPhi(+e.target.value)}
              className="ql-focus w-full accent-indigo-600 dark:accent-cyan-400"
            />
          </div>
          <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/70 space-y-2 font-mono text-xs tabular-nums">
            <div className="text-amber-700 dark:text-amber-300 font-bold">
              |ψ⟩ = {Math.cos(thRad / 2).toFixed(2)}|0⟩ + e^(i·{phi}°){Math.sin(thRad / 2).toFixed(2)}|1⟩
            </div>
            <div className="flex justify-between">
              <span>P(|0⟩) = cos²(θ/2)</span>
              <span>{(p0 * 100).toFixed(1)}%</span>
            </div>
            <div className="flex justify-between">
              <span>P(|1⟩) = sin²(θ/2)</span>
              <span>{(p1 * 100).toFixed(1)}%</span>
            </div>
          </div>
          <Link to="/quantum-lab/quantum/circuit-studio" className="ql-btn ql-btn-primary ql-focus px-4 py-2 text-xs">
            Build Multi-Qubit Circuits <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export const QuantumGatesPage: React.FC = () => {
  const [inputState, setInputState] = useState<'0' | '1' | '+'>('0');
  const baseState = useMemo(() => {
    const st = initialState([inputState === '1' ? 1 : 0]);
    return inputState === '+' ? applyStep(st, { label: 'H', gate: 'H', q: 0 }, 1) : st;
  }, [inputState]);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <SEOHead title="Quantum Gate Explorer | KaizenQ" description="Unitary matrix definitions and live input-to-output action for quantum gates." />
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">Quantum Gate Explorer</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">Exact unitary matrices and live output for any test state.</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-mono">
          <span className="text-slate-500">Test input:</span>
          {(['0', '1', '+'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setInputState(k)}
              className={`ql-btn ql-focus px-2.5 py-1 text-xs ${
                inputState === k ? 'ql-btn-primary' : 'ql-btn-surface'
              }`}
            >
              |{k}⟩
            </button>
          ))}
        </div>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.entries(GATES).map(([key, def]) => {
          const out = applyStep(baseState, { label: key, gate: key, q: 0 }, 1);
          const red = reducedDensity(out, 0, 1);
          return (
            <div key={key} className="p-5 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/40 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-lg bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-heading font-bold text-sm">{key}</span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{def.name}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{def.desc}</p>
              <div className="font-mono text-xs text-indigo-700 dark:text-cyan-300 pt-1">
                {def.m.map((row, idx) => (
                  <div key={idx}>[ {row.map(fmtC).join(' ,  ')} ]</div>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-200/50 dark:border-slate-800/60 font-mono text-[11px] space-y-0.5 tabular-nums">
                <div className="text-amber-700 dark:text-amber-300 font-semibold">
                  {key}|{inputState}⟩ = ({fmtC(out[0])})|0⟩ + ({fmtC(out[1])})|1⟩
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Bloch: ({red.vec[0].toFixed(2)}, {red.vec[1].toFixed(2)}, {red.vec[2].toFixed(2)})
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const QuantumAlgorithmsPage: React.FC = () => {
  const [eveEnabled, setEveEnabled] = useState(false);
  const [bb84Rows, setBb84Rows] = useState<Array<{
    bit: number; aliceBasis: 'Z' | 'X'; bobBasis: 'Z' | 'X'; bobBit: number; sifted: boolean; match: boolean;
  }>>([]);

  const runBb84 = () => {
    const rows = Array.from({ length: 12 }, () => {
      const bit = Math.random() < 0.5 ? 0 : 1;
      const aliceBasis: 'Z' | 'X' = Math.random() < 0.5 ? 'Z' : 'X';
      const bobBasis: 'Z' | 'X' = Math.random() < 0.5 ? 'Z' : 'X';
      let transmittedBit = bit;
      let transmittedBasis: 'Z' | 'X' = aliceBasis;
      if (eveEnabled) {
        const eveBasis: 'Z' | 'X' = Math.random() < 0.5 ? 'Z' : 'X';
        transmittedBit = eveBasis === aliceBasis ? bit : Math.random() < 0.5 ? 0 : 1;
        transmittedBasis = eveBasis;
      }
      const bobBit = bobBasis === transmittedBasis ? transmittedBit : Math.random() < 0.5 ? 0 : 1;
      const sifted = aliceBasis === bobBasis;
      return { bit, aliceBasis, bobBasis, bobBit, sifted, match: sifted && bit === bobBit };
    });
    setBb84Rows(rows);
  };

  const siftedRows = bb84Rows.filter((r) => r.sifted);
  const errors = siftedRows.filter((r) => !r.match).length;
  const qber = siftedRows.length > 0 ? ((errors / siftedRows.length) * 100).toFixed(1) : '0.0';

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      <SEOHead title="Quantum Algorithms & QKD | KaizenQ" description="Interactive walkthroughs for Deutsch–Jozsa, Grover Search, Teleportation, and BB84 QKD." />
      <header className="space-y-1 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">Quantum Algorithm Explorer</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">Open any algorithm directly in Circuit Studio or simulate BB84 Quantum Key Distribution below.</p>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {LESSONS.map((lesson) => {
          const steps = lesson.steps.map((s) => s.step).filter(Boolean) as NonNullable<typeof lesson.steps[number]['step']>[];
          const encoded = encodeCircuitParam(lesson.initialBits, steps);
          return (
            <div key={lesson.id} className="p-5 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/40 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-600 dark:text-cyan-400">
                  {lesson.qubits} Qubits • {lesson.steps.length} Steps
                </div>
                <h2 className="font-heading text-base font-bold">{lesson.title}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">{lesson.subtitle}</p>
              </div>
              <Link
                to={`/quantum-lab/quantum/circuit-studio?c=${encodeURIComponent(encoded)}`}
                className="ql-btn ql-btn-primary ql-focus px-3 py-2 text-xs w-fit"
              >
                Run in Circuit Studio <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          );
        })}
      </div>

      {/* BB84 Quantum Key Distribution Interactive Simulator */}
      <section className="pt-6 border-t border-slate-200/60 dark:border-slate-800/70 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold">BB84 Quantum Cryptography (QKD)</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">Simulate 12 photons sent from Alice to Bob and watch Eve’s eavesdropping spike the QBER (~25% expected).</p>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-mono cursor-pointer">
              <input type="checkbox" checked={eveEnabled} onChange={(e) => setEveEnabled(e.target.checked)} className="accent-rose-500" />
              Enable Eve (Intercept–Resend)
            </label>
            <button type="button" onClick={runBb84} className="ql-btn ql-btn-primary ql-focus px-3 py-1.5 text-xs">
              Run 12-Photon Exchange
            </button>
          </div>
        </div>

        {bb84Rows.length > 0 && (
          <div className="space-y-3">
            <div className="text-xs font-mono tabular-nums flex flex-wrap gap-4">
              <span>Sifted Key Bits: <strong>{siftedRows.length}</strong> / 12</span>
              <span>Errors: <strong className={errors > 0 ? 'text-rose-500' : 'text-emerald-500'}>{errors}</strong></span>
              <span>QBER: <strong className={Number(qber) > 10 ? 'text-rose-500' : 'text-emerald-500'}>{qber}%</strong></span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                    <th className="py-1.5 pr-3">Alice Bit</th>
                    <th className="py-1.5 pr-3">Alice Basis</th>
                    <th className="py-1.5 pr-3">Bob Basis</th>
                    <th className="py-1.5 pr-3">Bob Bit</th>
                    <th className="py-1.5">Sifted?</th>
                  </tr>
                </thead>
                <tbody>
                  {bb84Rows.map((r, i) => (
                    <tr key={i} className={`border-b border-slate-200/40 dark:border-slate-800/40 ${r.sifted ? '' : 'opacity-40'}`}>
                      <td className="py-1 pr-3">{r.bit}</td>
                      <td className="py-1 pr-3">{r.aliceBasis}</td>
                      <td className="py-1 pr-3">{r.bobBasis}</td>
                      <td className="py-1 pr-3">{r.bobBit}</td>
                      <td className={`py-1 font-bold ${!r.sifted ? 'text-slate-400' : r.match ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {!r.sifted ? 'Discarded' : r.match ? 'Keep ✓' : 'Error ✗'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export const QuantumMeasurementPage: React.FC = () => {
  const [presetId, setPresetId] = useState<string>(PRESETS[0].id);
  const selectedPreset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  const st = useMemo(() => replaySteps(selectedPreset.bs, selectedPreset.seq), [selectedPreset]);
  const probs = useMemo(() => probabilities(st), [st]);
  const n = selectedPreset.bs.length;
  const [counts, setCounts] = useState<Record<string, number>>({});
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const runShots = (nShots: number) => {
    const res = sampleShots(probs, n, nShots);
    setCounts(res.counts);
  };

  const labels = useMemo(
    () => Array.from({ length: 1 << n }, (_, i) => i.toString(2).padStart(n, '0')),
    [n]
  );

  const tvd = useMemo(() => {
    if (total === 0) return 0;
    return (
      0.5 *
      labels.reduce((sum, b, i) => sum + Math.abs((counts[b] || 0) / total - probs[i]), 0)
    );
  }, [counts, labels, probs, total]);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6 max-w-3xl">
      <SEOHead title="Measurement & Probability | KaizenQ" description="Born rule sampling, shot histograms, and total variation distance." />
      <header className="space-y-2 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">Measurement &amp; Probability</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">{selectedPreset.note}</p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPresetId(p.id);
                setCounts({});
              }}
              className={`ql-btn ql-focus px-2.5 py-1 text-xs ${
                presetId === p.id ? 'ql-btn-primary' : 'ql-btn-surface'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => runShots(100)} className="ql-btn ql-btn-surface ql-focus px-3 py-1.5 text-xs font-mono">100 Shots</button>
        <button type="button" onClick={() => runShots(1000)} className="ql-btn ql-btn-surface ql-focus px-3 py-1.5 text-xs font-mono">1,000 Shots</button>
        <button type="button" onClick={() => runShots(10000)} className="ql-btn ql-btn-primary ql-focus px-3 py-1.5 text-xs font-mono">10,000 Shots</button>
        {total > 0 && (
          <span className="ml-2 text-xs font-mono text-indigo-600 dark:text-cyan-400">
            TVD Error: {(tvd * 100).toFixed(2)}%
          </span>
        )}
      </div>
      <div className="space-y-3 font-mono text-xs tabular-nums">
        {labels.map((b, i) => {
          const observed = total > 0 ? ((counts[b] || 0) / total) * 100 : 0;
          return (
            <div key={b} className="space-y-1">
              <div className="flex justify-between">
                <span>|{b}⟩</span>
                <span>Theory: {(probs[i] * 100).toFixed(1)}% {total > 0 && `• Observed: ${observed.toFixed(1)}% (${counts[b] || 0})`}</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-200/70 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all" style={{ width: `${total > 0 ? observed : probs[i] * 100}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
