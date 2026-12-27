import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Atom,
  Award,
  CheckCircle2,
  Circle,
  Copy,
  Check,
  Cpu,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Terminal,
  Undo2,
  Pause,
  Compass,
  Zap,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/contexts/ThemeContext';
import { SEOHead } from '@/components/seo/SEOHead';

/* Advanced Quantum Lab — exact state-vector simulator (1–3 qubits).
   Scientific representation: Dirac notation, amplitudes + phases, reduced
   density matrices, interactive 3D Bloch vectors (θ, φ, purity), von Neumann
   entropy, concurrence (2 qubits), expectation values, circuit diagram,
   OpenQASM 2.0 export, and interference visualization. */

type C = { re: number; im: number };
const c = (re = 0, im = 0): C => ({ re, im });
const add = (a: C, b: C) => c(a.re + b.re, a.im + b.im);
const mul = (a: C, b: C) => c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const conj = (a: C) => c(a.re, -a.im);
const abs2 = (a: C) => a.re * a.re + a.im * a.im;
const fmt = (x: number, d = 3) => (Math.abs(x) < 0.0005 ? '0' : x.toFixed(d).replace(/0+$/, '').replace(/\.$/, ''));
const fmtC = (a: C) =>
  Math.abs(a.im) < 0.0005 ? fmt(a.re) : `${fmt(a.re)}${a.im >= 0 ? '+' : ''}${fmt(a.im)}i`;
const basis = (i: number, n: number) => i.toString(2).padStart(n, '0');
const bitAt = (i: number, q: number, n: number) => (i >> (n - 1 - q)) & 1;
const S = Math.SQRT1_2;

type GateDef = { m: C[][]; eq: string; desc: string; name: string };
const GATES: Record<string, GateDef> = {
  H: { name: 'Hadamard', m: [[c(S), c(S)], [c(S), c(-S)]], eq: 'H = (1/√2)[[1,1],[1,−1]]', desc: 'Creates an equal superposition (50-50).' },
  X: { name: 'Pauli-X (NOT)', m: [[c(0), c(1)], [c(1), c(0)]], eq: 'X = [[0,1],[1,0]]', desc: 'Flips the qubit: |0⟩ ↔ |1⟩.' },
  Y: { name: 'Pauli-Y', m: [[c(0), c(0, -1)], [c(0, 1), c(0)]], eq: 'Y = [[0,−i],[i,0]]', desc: 'Bit flip combined with a phase factor of i.' },
  Z: { name: 'Pauli-Z', m: [[c(1), c(0)], [c(0), c(-1)]], eq: 'Z = [[1,0],[0,−1]]', desc: 'Phase flip: |1⟩ → −|1⟩. Probabilities unchanged.' },
  S: { name: 'Phase (π/2)', m: [[c(1), c(0)], [c(0), c(0, 1)]], eq: 'S = [[1,0],[0,i]]', desc: 'Rotates the phase by 90° around Z.' },
  T: { name: 'T-Gate (π/4)', m: [[c(1), c(0)], [c(0), c(S, S)]], eq: 'T = [[1,0],[0,e^{iπ/4}]]', desc: 'Rotates the phase by 45° around Z.' },
};

const rotGate = (axis: string, deg: number): GateDef => {
  const t = (deg * Math.PI) / 180;
  const co = Math.cos(t / 2);
  const si = Math.sin(t / 2);
  if (axis === 'Rx') {
    return { name: `Rx(${deg}°)`, m: [[c(co), c(0, -si)], [c(0, -si), c(co)]], eq: `Rx(${deg}°) = cos(θ/2)I − i·sin(θ/2)X`, desc: `Rotation of ${deg}° about the X axis.` };
  }
  if (axis === 'Ry') {
    return { name: `Ry(${deg}°)`, m: [[c(co), c(-si)], [c(si), c(co)]], eq: `Ry(${deg}°) = [[cos θ/2, −sin θ/2],[sin θ/2, cos θ/2]]`, desc: `Rotation of ${deg}° about the Y axis.` };
  }
  return { name: `Rz(${deg}°)`, m: [[c(co, -si), c(0)], [c(0), c(co, si)]], eq: `Rz(${deg}°) = diag(e^{−iθ/2}, e^{iθ/2})`, desc: `Phase rotation of ${deg}° about the Z axis.` };
};

function applyMatrix(state: C[], m: C[][], q: number, n: number): C[] {
  const out = state.map((x) => ({ ...x }));
  for (let i = 0; i < state.length; i++) {
    if (bitAt(i, q, n) === 0) {
      const j = i | (1 << (n - 1 - q));
      const a = state[i];
      const b = state[j];
      out[i] = add(mul(m[0][0], a), mul(m[0][1], b));
      out[j] = add(mul(m[1][0], a), mul(m[1][1], b));
    }
  }
  return out;
}

function applyTwo(state: C[], kind: string, a: number, b: number, n: number): C[] {
  const out = state.map((x) => ({ ...x }));
  for (let i = 0; i < state.length; i++) {
    const ba = bitAt(i, a, n);
    const bb = bitAt(i, b, n);
    if (kind === 'CNOT' && ba === 1 && bb === 0) {
      const j = i | (1 << (n - 1 - b));
      out[i] = state[j];
      out[j] = state[i];
    }
    if (kind === 'CZ' && ba === 1 && bb === 1) {
      out[i] = c(-state[i].re, -state[i].im);
    }
    if (kind === 'SWAP' && ba === 0 && bb === 1) {
      const j = (i | (1 << (n - 1 - a))) & ~(1 << (n - 1 - b));
      out[i] = state[j];
      out[j] = state[i];
    }
  }
  return out;
}

/* Reduced density matrix ρ_q and Bloch vector r = (⟨X⟩, ⟨Y⟩, ⟨Z⟩) */
function reduced(state: C[], q: number, n: number) {
  let r00 = 0;
  let r11 = 0;
  let r01 = c();
  for (let i = 0; i < state.length; i++) {
    if (bitAt(i, q, n) === 0) {
      r00 += abs2(state[i]);
      const j = i | (1 << (n - 1 - q));
      r01 = add(r01, mul(state[i], conj(state[j])));
    } else {
      r11 += abs2(state[i]);
    }
  }
  const vec: [number, number, number] = [2 * r01.re, -2 * r01.im, r00 - r11];
  const len = Math.min(1, Math.hypot(...vec));
  const purity = (1 + len * len) / 2;
  const l1 = (1 + len) / 2;
  const l2 = (1 - len) / 2;
  const entropy =
    -(l1 > 1e-12 ? l1 * Math.log2(l1) : 0) - (l2 > 1e-12 ? l2 * Math.log2(l2) : 0);
  const theta = (Math.acos(Math.max(-1, Math.min(1, vec[2] / (len || 1)))) * 180) / Math.PI;
  const phi = (Math.atan2(vec[1], vec[0]) * 180) / Math.PI;
  return { r00, r11, r01, vec, len, purity, entropy, theta, phi };
}

function concurrence(state: C[], n: number): number | null {
  if (n !== 2) return null;
  const yy = applyMatrix(applyMatrix(state.map(conj), GATES.Y.m, 0, n), GATES.Y.m, 1, n);
  let s = c();
  for (let i = 0; i < 4; i++) s = add(s, mul(conj(state[i]), yy[i]));
  return Math.min(1, Math.hypot(s.re, s.im));
}

type Step = { label: string; gate: string; q?: number; a?: number; b?: number; deg?: number };

function toOpenQasm(n: number, bits: number[], steps: Step[]): string {
  const lines = [
    'OPENQASM 2.0;',
    'include "qelib1.inc";',
    `qreg q[${n}];`,
    `creg c[${n}];`,
  ];
  bits.forEach((b, i) => {
    if (b === 1) lines.push(`x q[${i}];`);
  });
  for (const s of steps) {
    if (s.gate === 'CNOT') lines.push(`cx q[${s.a}],q[${s.b}];`);
    else if (s.gate === 'CZ') lines.push(`cz q[${s.a}],q[${s.b}];`);
    else if (s.gate === 'SWAP') lines.push(`swap q[${s.a}],q[${s.b}];`);
    else if (s.gate === 'Rx' || s.gate === 'Ry' || s.gate === 'Rz') {
      const rad = (((s.deg || 0) * Math.PI) / 180).toFixed(4);
      lines.push(`${s.gate.toLowerCase()}(${rad}) q[${s.q}];`);
    } else {
      lines.push(`${s.gate.toLowerCase()} q[${s.q}];`);
    }
  }
  lines.push('measure q -> c;');
  return lines.join('\n');
}

interface BlochCanvasProps {
  vec: [number, number, number];
  label: string;
  sub: string;
  isDark: boolean;
  autoRotate: boolean;
  selected?: boolean;
  onSelect?: () => void;
}

function BlochCanvas({
  vec,
  label,
  sub,
  isDark,
  autoRotate,
  selected,
  onSelect,
}: BlochCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cur = useRef<[number, number, number]>([0, 0, 1]);
  const vecRef = useRef(vec);
  vecRef.current = vec;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const orbitRef = useRef({ yaw: 0.65, tilt: 0.42, dragging: false, lastX: 0, lastY: 0 });

  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia('(max-width: 768px)').matches ||
      window.matchMedia('(pointer: coarse)').matches);
  const cssSize = isMobile ? 220 : 270;

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(cssSize * dpr);
    cv.height = Math.round(cssSize * dpr);

    const seg = isMobile ? 40 : 64;
    const latCount: number = isMobile ? 3 : 5;
    const lonCount = isMobile ? 4 : 6;
    const frameMs = isMobile ? 1000 / 30 : 0;
    const lerp = isMobile ? 0.12 : 0.08;

    let raf = 0;
    let running = false;
    let last = 0;

    const draw = (t: number) => {
      if (!running) return;
      raf = requestAnimationFrame(draw);
      if (frameMs && t - last < frameMs) return;
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;

      if (autoRotateRef.current && !orbitRef.current.dragging) {
        orbitRef.current.yaw += dt * 0.42;
      }

      const target = vecRef.current;
      cur.current = cur.current.map((v, i) => v + (target[i] - v) * lerp) as [
        number,
        number,
        number,
      ];
      const [vx, vy, vz] = cur.current;
      const dark = isDarkRef.current;

      const W = cv.width;
      const cx = W / 2;
      const cy = W / 2;
      const R = W * 0.34;
      const ang = orbitRef.current.yaw;
      const tilt = orbitRef.current.tilt;

      const proj = (x: number, y: number, z: number) => {
        const xr = x * Math.cos(ang) - y * Math.sin(ang);
        const yr = x * Math.sin(ang) + y * Math.cos(ang);
        const y2 = yr * Math.cos(tilt) - z * Math.sin(tilt);
        const z2 = yr * Math.sin(tilt) + z * Math.cos(tilt);
        const s = R * (1 + z2 * 0.12);
        return [cx + xr * s, cy - y2 * s, z2] as const;
      };

      ctx.clearRect(0, 0, W, W);

      // Sphere Ambient Backdrop
      const g = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.06, cx, cy, R * 1.25);
      if (dark) {
        g.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
        g.addColorStop(0.55, 'rgba(99, 102, 241, 0.18)');
        g.addColorStop(1, 'rgba(15, 23, 42, 0.65)');
      } else {
        g.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
        g.addColorStop(0.55, 'rgba(199, 210, 254, 0.55)');
        g.addColorStop(1, 'rgba(99, 102, 241, 0.15)');
      }
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = dark ? 'rgba(56, 189, 248, 0.45)' : 'rgba(99, 102, 241, 0.55)';
      ctx.lineWidth = 1.6 * dpr;
      ctx.stroke();

      const ring = (pts: [number, number, number][], col: string, w = 1) => {
        ctx.beginPath();
        pts.forEach((p, i) => {
          const [px, py] = proj(...p);
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        });
        ctx.strokeStyle = col;
        ctx.lineWidth = w * dpr;
        ctx.stroke();
      };

      // Latitude rings
      for (let k = 0; k < latCount; k++) {
        const z = latCount === 1 ? 0 : -2 / 3 + (4 / 3) * (k / (latCount - 1));
        const r = Math.sqrt(Math.max(0, 1 - z * z));
        const equator = Math.abs(z) < 0.01;
        ring(
          Array.from({ length: seg + 1 }, (_, s) => {
            const a = (s / seg) * 2 * Math.PI;
            return [r * Math.cos(a), r * Math.sin(a), z] as [number, number, number];
          }),
          equator
            ? dark
              ? 'rgba(251, 146, 60, 0.78)'
              : 'rgba(234, 88, 12, 0.8)'
            : dark
              ? 'rgba(148, 163, 184, 0.22)'
              : 'rgba(99, 102, 241, 0.24)',
          equator ? 1.8 : 0.9
        );
      }

      // Longitude meridians
      for (let k = 0; k < lonCount; k++) {
        const ph = (k * Math.PI) / lonCount;
        ring(
          Array.from({ length: seg + 1 }, (_, s) => {
            const th = (s / seg) * 2 * Math.PI;
            return [
              Math.sin(th) * Math.cos(ph),
              Math.sin(th) * Math.sin(ph),
              Math.cos(th),
            ] as [number, number, number];
          }),
          dark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(99, 102, 241, 0.18)',
          0.9
        );
      }

      // Axes + basis labels
      const axis = (v: [number, number, number], txt: string, col: string) => {
        const [x1, y1] = proj(-v[0] * 1.1, -v[1] * 1.1, -v[2] * 1.1);
        const [x2, y2] = proj(v[0] * 1.22, v[1] * 1.22, v[2] * 1.22);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2 * dpr;
        ctx.setLineDash([4 * dpr, 4 * dpr]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        ctx.font = `600 ${Math.round((isMobile ? 11 : 12.5) * dpr)}px 'JetBrains Mono', ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(txt, x2, y2 - 4 * dpr);
      };
      axis([1, 0, 0], 'x |+⟩', dark ? '#34d399' : '#059669');
      axis([0, 1, 0], 'y |+i⟩', dark ? '#38bdf8' : '#0284c7');
      axis([0, 0, 1], 'z |0⟩', dark ? '#a78bfa' : '#6d28d9');

      const [bx, by] = proj(0, 0, -1.28);
      ctx.fillStyle = dark ? '#fb923c' : '#ea580c';
      ctx.font = `600 ${Math.round((isMobile ? 11 : 12.5) * dpr)}px 'JetBrains Mono', ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('|1⟩', bx, by + 12 * dpr);

      // Phase arc φ
      const phi = Math.atan2(vy, vx);
      const rr = Math.hypot(vx, vy);
      if (rr > 0.08) {
        ring(
          Array.from({ length: (isMobile ? 16 : 32) + 1 }, (_, s) => {
            const a = (phi * s) / (isMobile ? 16 : 32);
            return [Math.cos(a), Math.sin(a), 0] as [number, number, number];
          }),
          dark ? 'rgba(56, 189, 248, 0.92)' : 'rgba(2, 132, 199, 0.9)',
          2.6
        );
      }

      // State vector arrow
      const [ax, ay] = proj(vx, vy, vz);
      if (!isMobile) {
        ctx.shadowColor = '#f97316';
        ctx.shadowBlur = 12 * dpr;
      }
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ax, ay);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 4 * dpr;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ax, ay, 7.5 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = '#fb923c';
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(cx, cy, 3.5 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#e2e8f0' : '#312e81';
      ctx.fill();
    };

    const start = () => {
      if (!running && !document.hidden) {
        running = true;
        last = 0;
        raf = requestAnimationFrame(draw);
      }
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const io =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            (entries) => entries.forEach((e) => (e.isIntersecting ? start() : stop())),
            { rootMargin: '80px' }
          )
        : null;
    if (io) io.observe(cv);
    else start();

    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [cssSize, isMobile]);

  return (
    <div
      onClick={onSelect}
      className={`p-3 transition-all cursor-pointer flex flex-col items-center rounded-xl ${
        selected
          ? 'ring-2 ring-indigo-500/60 dark:ring-cyan-400/60 bg-indigo-500/5 dark:bg-cyan-500/5'
          : 'hover:bg-slate-900/5 dark:hover:bg-white/5'
      }`}
    >
      <canvas
        ref={ref}
        onPointerDown={(e) => {
          orbitRef.current.dragging = true;
          orbitRef.current.lastX = e.clientX;
          orbitRef.current.lastY = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!orbitRef.current.dragging) return;
          const dx = e.clientX - orbitRef.current.lastX;
          const dy = e.clientY - orbitRef.current.lastY;
          orbitRef.current.lastX = e.clientX;
          orbitRef.current.lastY = e.clientY;
          orbitRef.current.yaw += dx * 0.012;
          orbitRef.current.tilt = Math.max(
            -1.35,
            Math.min(1.35, orbitRef.current.tilt + dy * 0.012)
          );
        }}
        onPointerUp={(e) => {
          orbitRef.current.dragging = false;
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {}
        }}
        style={{
          width: `min(${cssSize}px, 76vw)`,
          height: 'auto',
          aspectRatio: '1',
          touchAction: 'none',
        }}
        className="block cursor-grab active:cursor-grabbing select-none"
        aria-label={`Interactive 3D Bloch sphere ${label}`}
      />
      <div className="mt-2 flex items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
        <span>{label}</span>
        {selected && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white">
            Active
          </span>
        )}
      </div>
      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 text-center mt-0.5">
        {sub}
      </div>
    </div>
  );
}

export function QuantumLab() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const [bits, setBits] = useState<number[]>([0, 0]);
  const [state, setState] = useState<C[] | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [selected, setSelected] = useState(0);
  const [control, setControl] = useState(0);
  const [target, setTarget] = useState(1);
  const [angle, setAngle] = useState(90);
  const [autoRotate, setAutoRotate] = useState(true);
  const [copiedQasm, setCopiedQasm] = useState(false);
  const [activeInspectorTab, setActiveInspectorTab] = useState<'state' | 'density' | 'challenges'>('state');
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
  const probs = useMemo(() => (state ? state.map(abs2) : []), [state]);
  const reds = useMemo(() => (state ? bits.map((_, i) => reduced(state, i, n)) : []), [state, bits, n]);
  const conc = state ? concurrence(state, n) : null;
  const stateEq = state
    ? '|ψ⟩ = ' +
      state
        .map((a, i) => (Math.hypot(a.re, a.im) > 0.0005 ? `(${fmtC(a)})|${basis(i, n)}⟩` : null))
        .filter(Boolean)
        .join(' + ')
    : '—';

  const say = (s: string) => setLog((l) => [s, ...l].slice(0, 12));

  const award = (id: string, pts: number, msg: string) => {
    if (!done[id]) {
      setDone((d) => ({ ...d, [id]: true }));
      setXp((x) => x + pts);
      say(`🏆 Challenge complete: ${msg} (+${pts} XP)`);
      toast.success(`Challenge complete: ${msg} (+${pts} XP)`);
    }
  };

  const checkChallenges = (st: C[], nn: number) => {
    const p = st.map(abs2);
    if (nn >= 1 && p.some((x) => Math.abs(x - 0.5) < 0.01) && p.filter((x) => x > 0.01).length === 2) {
      award('super', 10, 'Created a superposition');
    }
    if (nn === 2 && Math.abs(p[0] - 0.5) < 0.01 && Math.abs(p[3] - 0.5) < 0.01) {
      award('bell', 25, 'Bell state entanglement');
    }
    if (nn === 3 && Math.abs(p[0] - 0.5) < 0.01 && Math.abs(p[7] - 0.5) < 0.01) {
      award('ghz', 40, 'GHZ 3-qubit entanglement');
    }
    if (st.some((a) => a.re < -0.1)) {
      award('phase', 15, 'Negative amplitude / phase interference');
    }
  };

  const initial = (bs: number[]) => {
    const idx = parseInt(bs.join(''), 2);
    return Array.from({ length: 2 ** bs.length }, (_, i) => c(i === idx ? 1 : 0));
  };

  const convert = (bs = bits) => {
    const st = initial(bs);
    setState(st);
    setSteps([]);
    setMeasured(null);
    setShots({});
    setSelected(0);
    setControl(0);
    setTarget(bs.length > 1 ? 1 : 0);
    setEquation(`|${bs.join('')}⟩ → state vector initialized with ${2 ** bs.length} amplitudes (2^${bs.length})`);
    setMatrix([]);
    say(`Converted bits ${bs.join('')} → quantum register |${bs.join('')}⟩.`);
  };

  const pushStep = (st: C[], step: Step, eq: string, mat: C[][] | null, msg: string) => {
    setState(st);
    setSteps((s) => [...s, step]);
    setMeasured(null);
    setEquation(eq);
    setMatrix(mat ? mat.map((r) => '[ ' + r.map(fmtC).join('   ') + ' ]') : []);
    say(msg);
    checkChallenges(st, n);
  };

  const gate = (g: string) => {
    if (!state) return;
    const d = GATES[g];
    pushStep(
      applyMatrix(state, d.m, selected, n),
      { label: `${g} q${selected}`, gate: g, q: selected },
      `${d.eq}  on q${selected}`,
      d.m,
      `${g} gate on q${selected}: ${d.desc}`
    );
  };

  const rot = (axis: string) => {
    if (!state) return;
    const d = rotGate(axis, angle);
    pushStep(
      applyMatrix(state, d.m, selected, n),
      { label: `${axis}(${angle}°) q${selected}`, gate: axis, q: selected, deg: angle },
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
      SWAP: `SWAP q${control}↔q${target}: swaps qubit states`,
    };
    pushStep(
      applyTwo(state, kind, control, target, n),
      { label: `${kind} q${control}→q${target}`, gate: kind, a: control, b: target },
      eqs[kind],
      null,
      `${kind} applied between q${control} and q${target}.`
    );
  };

  const applyStepTo = (st: C[], s: Step, nn: number) =>
    s.gate === 'CNOT' || s.gate === 'CZ' || s.gate === 'SWAP'
      ? applyTwo(st, s.gate, s.a!, s.b!, nn)
      : applyMatrix(st, (GATES[s.gate] || rotGate(s.gate, s.deg || 90)).m, s.q!, nn);

  const undo = () => {
    if (!steps.length) return;
    const rest = steps.slice(0, -1);
    setState(rest.reduce((st, s) => applyStepTo(st, s, n), initial(bits)));
    setSteps(rest);
    setMeasured(null);
    say('Undid last gate.');
  };

  const replay = async () => {
    if (replaying || !steps.length) return;
    setReplaying(true);
    let st = initial(bits);
    setState(st);
    say('▶ Replay started: step-by-step state evolution…');
    for (const s of steps) {
      await new Promise((r) => setTimeout(r, 850));
      st = applyStepTo(st, s, n);
      setState(st);
      setEquation(`Replay: ${s.label}`);
    }
    setReplaying(false);
    say('Replay complete.');
  };

  const preset = (name: string) => {
    const conf: Record<string, { bs: number[]; seq: Step[]; note: string }> = {
      bell: {
        bs: [0, 0],
        seq: [{ label: 'H q0', gate: 'H', q: 0 }, { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 }],
        note: 'Bell state |Φ+⟩ = (|00⟩+|11⟩)/√2 — maximal 2-qubit entanglement.',
      },
      ghz: {
        bs: [0, 0, 0],
        seq: [
          { label: 'H q0', gate: 'H', q: 0 },
          { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
          { label: 'CNOT q0→q2', gate: 'CNOT', a: 0, b: 2 },
        ],
        note: 'GHZ state (|000⟩+|111⟩)/√2 — 3-qubit entanglement.',
      },
      interf: {
        bs: [0],
        seq: [
          { label: 'H q0', gate: 'H', q: 0 },
          { label: 'Z q0', gate: 'Z', q: 0 },
          { label: 'H q0', gate: 'H', q: 0 },
        ],
        note: 'Quantum Interference: H→Z→H maps |0⟩ → |1⟩ via phase inversion.',
      },
      phase: {
        bs: [0],
        seq: [{ label: 'H q0', gate: 'H', q: 0 }, { label: 'S q0', gate: 'S', q: 0 }],
        note: 'Phase state (|0⟩+i|1⟩)/√2 — Bloch vector points along +Y.',
      },
    };
    const p = conf[name];
    setBits(p.bs);
    setSelected(0);
    setControl(0);
    setTarget(p.bs.length > 1 ? 1 : 0);
    const st = p.seq.reduce((s, step) => applyStepTo(s, step, p.bs.length), initial(p.bs));
    setState(st);
    setSteps(p.seq);
    setMeasured(null);
    setShots({});
    setEquation(p.note);
    setMatrix([]);
    say(p.note);
    checkChallenges(st, p.bs.length);
  };

  const measure = (times = 1) => {
    if (!state) return;
    const counts = { ...shots };
    let last = '';
    for (let s = 0; s < times; s++) {
      let r = Math.random();
      let i = 0;
      while (i < probs.length - 1 && r > probs[i]) {
        r -= probs[i];
        i++;
      }
      last = basis(i, n);
      counts[last] = (counts[last] || 0) + 1;
    }
    setShots(counts);
    setMeasured(last);
    if (times === 1) {
      const idx = parseInt(last, 2);
      setState(state.map((_, i) => c(i === idx ? 1 : 0)));
      setEquation(`Born rule collapse: P(|${last}⟩) = ${fmt(probs[idx])} → measured |${last}⟩`);
      say(`Collapsed to |${last}⟩.`);
    } else {
      say(`Sampled ${times} non-destructive shots. Compare histogram with theory.`);
    }
  };

  const reset = () => {
    setState(null);
    setSteps([]);
    setMeasured(null);
    setShots({});
    setEquation('Classical register: b ∈ {0, 1}ⁿ');
    setMatrix([]);
    say('Lab reset.');
  };

  const handleCopyQasm = async () => {
    const qasm = toOpenQasm(n, bits, steps);
    try {
      await navigator.clipboard.writeText(qasm);
      setCopiedQasm(true);
      toast.success('OpenQASM 2.0 circuit copied!');
      setTimeout(() => setCopiedQasm(false), 1800);
    } catch {
      toast.error('Failed to copy OpenQASM.');
    }
  };

  const totalShots = Object.values(shots).reduce((a, b) => a + b, 0);
  const completedCount = ['super', 'phase', 'bell', 'ghz'].filter((k) => done[k]).length;

  const CHALLENGES = [
    { id: 'super', title: 'Create Superposition', pts: 10, hint: 'Convert to qubits and apply H gate to q0.' },
    { id: 'phase', title: 'Phase Interference', pts: 15, hint: 'Apply X then H, or H then Z to create negative amplitude.' },
    { id: 'bell', title: 'Bell Entanglement (2 Qubits)', pts: 25, hint: 'Use 2 qubits: H on q0, then CNOT q0→q1.' },
    { id: 'ghz', title: 'GHZ State (3 Qubits)', pts: 40, hint: 'Use 3 qubits: H on q0, CNOT q0→q1, then CNOT q0→q2.' },
  ];

  return (
    <div
      className="relative w-full min-h-screen font-sans antialiased text-slate-900 dark:text-slate-100 py-8 px-4 sm:px-8 lg:px-14 transition-colors overflow-x-hidden"
      style={{
        backgroundColor: isDark ? '#050816' : '#f4f6fc',
        backgroundImage: isDark
          ? 'radial-gradient(960px 520px at 10% -4%, rgba(56,189,248,0.16), transparent 60%), radial-gradient(880px 480px at 92% 2%, rgba(139,92,246,0.18), transparent 58%), radial-gradient(rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(180deg, #050816 0%, #090d1f 55%, #050816 100%)'
          : 'radial-gradient(960px 520px at 10% -4%, rgba(99,102,241,0.16), transparent 60%), radial-gradient(880px 480px at 92% 2%, rgba(249,115,22,0.13), transparent 58%), radial-gradient(rgba(100,116,139,0.14) 1px, transparent 1px), linear-gradient(180deg, #eef2ff 0%, #f6f8fd 48%, #fff7ed 100%)',
        backgroundSize: 'auto, auto, 24px 24px, auto',
      }}
    >
      <SEOHead
        title="KaizenQ 3D Quantum Lab | Interactive State-Vector Simulator"
        description="Interactive 1–3 qubit state-vector quantum simulator with drag-to-orbit 3D Bloch spheres, Dirac notation, circuit builder, and OpenQASM 2.0 export."
      />

      <div className="w-full space-y-6">
        {/* Top Hero & Telemetry Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-cyan-300 border border-indigo-200 dark:border-cyan-500/30 font-heading text-[11px] font-bold uppercase tracking-[0.1em]">
                <Atom className="w-3.5 h-3.5" />
                3D Quantum Simulator
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 font-mono tabular-nums text-[11px] font-semibold">
                <Award className="w-3.5 h-3.5" />
                {xp} / 90 XP ({completedCount}/4 Missions)
              </span>
            </div>

            <h1 className="font-heading text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-[-0.025em] leading-[1.12] text-slate-900 dark:text-white">
              KaizenQ Quantum Lab
            </h1>
            <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300/90">
              Exact 1–3 qubit state-vector engine with interactive 3D Bloch spheres (drag to orbit), live Dirac equations, density matrices, and OpenQASM 2.0 export.
            </p>
          </div>

          {/* Preset Experiments Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'bell', label: 'Bell State' },
              { id: 'ghz', label: 'GHZ (3Q)' },
              { id: 'interf', label: 'Interference' },
              { id: 'phase', label: 'Phase +Y' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => preset(p.id)}
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-cyan-500 text-xs font-bold text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-2xs"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Step 1: Register Initialization */}
        <section className="py-5 border-b border-slate-200/70 dark:border-slate-800/70 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-[0.08em] text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-indigo-600 dark:text-cyan-400" />
                <span>1. Quantum Register ({n} {n === 1 ? 'Qubit' : 'Qubits'})</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {state
                  ? 'Quantum register active. Apply gates below or reset to change qubit count.'
                  : 'Click a bit to toggle 0/1, adjust qubit count (1–3), then convert to qubits.'}
              </p>
            </div>

            {state && (
              <button
                type="button"
                onClick={reset}
                className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Register</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {bits.map((b, i) => (
              <button
                key={i}
                type="button"
                disabled={Boolean(state)}
                onClick={() => setBits(bits.map((x, j) => (j === i ? 1 - x : x)))}
                className={`w-16 h-20 rounded-2xl border-2 flex flex-col items-center justify-center font-black transition-all ${
                  b
                    ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400'
                    : 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-cyan-300'
                } ${state ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:scale-105'}`}
              >
                <span className="text-2xl leading-none">{b}</span>
                <span className="text-[10px] font-mono mt-1 opacity-80">q{i}</span>
              </button>
            ))}

            {!state && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={n >= 3}
                  onClick={() => setBits([...bits, 0])}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  + Add Qubit
                </button>
                <button
                  type="button"
                  disabled={n <= 1}
                  onClick={() => setBits(bits.slice(0, -1))}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  − Remove
                </button>
                <button
                  type="button"
                  onClick={() => convert()}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white text-xs font-black shadow-lg shadow-indigo-500/20 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Convert Bits → Qubits</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Live Dirac Equation Telemetry Banner */}
        <section className="py-5 border-b border-slate-200/70 dark:border-slate-800/70 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-700 dark:text-cyan-400 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5" />
              Live Dirac State &amp; Operator Telemetry
            </span>
            {state && (
              <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                Σ|αᵢ|² = {fmt(probs.reduce((a, b) => a + b, 0))} ✓
              </span>
            )}
          </div>
          <div className="font-mono text-xs sm:text-sm space-y-1.5 break-words">
            <div className="text-slate-700 dark:text-slate-300">{equation}</div>
            <div className="text-amber-600 dark:text-amber-300 text-sm sm:text-base font-bold">{stateEq}</div>
            {matrix.length > 0 && (
              <div className="text-indigo-600 dark:text-indigo-300 text-xs pt-1 space-y-0.5">
                {matrix.map((r, i) => (
                  <div key={i}>{r}</div>
                ))}
              </div>
            )}
            {conc !== null && (
              <div className="text-xs text-sky-700 dark:text-cyan-300 pt-1">
                Concurrence C = {fmt(conc)}{' '}
                {conc > 0.99 ? '(Maximally Entangled)' : conc < 0.01 ? '(Separable)' : '(Partially Entangled)'}
              </div>
            )}
          </div>
        </section>

        {state && (
          <>
            {/* Main 2-Column Interactive Studio */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left (7 cols): 3D Bloch Spheres + Circuit */}
              <div className="xl:col-span-7 space-y-6">
                {/* 3D Bloch Spheres */}
                <section className="py-2 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-[0.08em] flex items-center gap-2">
                        <Compass className="w-4 h-4 text-indigo-600 dark:text-cyan-400" />
                        <span>2. Interactive 3D Bloch Spheres</span>
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Drag any sphere to orbit in 3D. Shorter arrow (|r| &lt; 1) indicates entanglement.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAutoRotate((v) => !v)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{autoRotate ? 'Pause Spin' : 'Auto-Spin'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {reds.map((r, i) => (
                      <BlochCanvas
                        key={i}
                        vec={r.vec}
                        isDark={isDark}
                        autoRotate={autoRotate}
                        selected={selected === i}
                        onSelect={() => setSelected(i)}
                        label={`Qubit ${i}`}
                        sub={`|r|=${fmt(r.len, 2)} • θ=${fmt(r.theta, 0)}° • φ=${fmt(r.phi, 0)}°`}
                      />
                    ))}
                  </div>
                </section>

                {/* Quantum Circuit Diagram + OpenQASM Export */}
                <section className="pt-6 border-t border-slate-200/70 dark:border-slate-800/70 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-[0.08em] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-600 dark:text-cyan-400" />
                      <span>3. Quantum Circuit Diagram</span>
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={undo}
                        disabled={!steps.length}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        <span>Undo</span>
                      </button>
                      <button
                        type="button"
                        onClick={replay}
                        disabled={!steps.length || replaying}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{replaying ? 'Playing...' : 'Replay'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyQasm}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedQasm ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedQasm ? 'Copied QASM' : 'Copy OpenQASM'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-3">
                    <svg
                      width={Math.max(420, 130 + steps.length * 92)}
                      height={n * 56 + 30}
                      role="img"
                      aria-label="Quantum circuit"
                    >
                      {bits.map((_, q) => (
                        <g key={q}>
                          <text
                            x={8}
                            y={q * 56 + 40}
                            fontWeight="bold"
                            fontSize={13}
                            fill={isDark ? '#38bdf8' : '#4c1d95'}
                          >
                            q{q} |{bits[q]}⟩
                          </text>
                          <line
                            x1={70}
                            y1={q * 56 + 35}
                            x2={120 + steps.length * 92}
                            y2={q * 56 + 35}
                            stroke={isDark ? '#334155' : '#a78bfa'}
                            strokeWidth={2}
                          />
                        </g>
                      ))}
                      {steps.map((s, i) => {
                        const x = 100 + i * 92;
                        if (s.a !== undefined) {
                          return (
                            <g key={i}>
                              <line
                                x1={x}
                                y1={s.a * 56 + 35}
                                x2={x}
                                y2={s.b! * 56 + 35}
                                stroke="#f97316"
                                strokeWidth={2.5}
                              />
                              <circle cx={x} cy={s.a * 56 + 35} r={6.5} fill="#f97316" />
                              <circle
                                cx={x}
                                cy={s.b! * 56 + 35}
                                r={15}
                                fill={isDark ? '#0f172a' : '#fff'}
                                stroke="#f97316"
                                strokeWidth={2.5}
                              />
                              <text
                                x={x}
                                y={s.b! * 56 + 40}
                                textAnchor="middle"
                                fontWeight="bold"
                                fill="#f97316"
                              >
                                {s.gate === 'SWAP' ? '×' : s.gate === 'CZ' ? 'Z' : '⊕'}
                              </text>
                              <text
                                x={x}
                                y={n * 56 + 24}
                                textAnchor="middle"
                                fontSize={10.5}
                                fill={isDark ? '#94a3b8' : '#6d28d9'}
                              >
                                {s.label}
                              </text>
                            </g>
                          );
                        }
                        return (
                          <g key={i}>
                            <rect
                              x={x - 24}
                              y={s.q! * 56 + 13}
                              width={48}
                              height={44}
                              rx={10}
                              fill={isDark ? '#0284c7' : '#6d28d9'}
                            />
                            <text
                              x={x}
                              y={s.q! * 56 + 40}
                              textAnchor="middle"
                              fontWeight="bold"
                              fill="#fff"
                              fontSize={s.gate.length > 2 ? 10.5 : 15}
                            >
                              {s.gate}
                              {s.deg ? `${s.deg}°` : ''}
                            </text>
                            <text
                              x={x}
                              y={n * 56 + 24}
                              textAnchor="middle"
                              fontSize={10.5}
                              fill={isDark ? '#94a3b8' : '#6d28d9'}
                            >
                              {s.label}
                            </text>
                          </g>
                        );
                      })}
                      {steps.length === 0 && (
                        <text x={90} y={40} fontSize={13} fill={isDark ? '#64748b' : '#6d28d9'}>
                          Apply a quantum gate to build your circuit…
                        </text>
                      )}
                    </svg>
                  </div>
                </section>
              </div>

              {/* Right (5 cols): Gates + Measurement */}
              <div className="xl:col-span-5 space-y-6">
                {/* Gate Palette */}
                <section className="py-2 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-[0.08em] flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-indigo-600 dark:text-cyan-400" />
                      <span>4. Quantum Gate Palette</span>
                    </h2>
                    <select
                      value={selected}
                      onChange={(e) => setSelected(+e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
                    >
                      {bits.map((_, i) => (
                        <option key={i} value={i}>
                          Target: Qubit {i}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {Object.entries(GATES).map(([key, def]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => gate(key)}
                        title={`${def.name}: ${def.desc}`}
                        className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-heading font-bold text-sm shadow-sm cursor-pointer flex flex-col items-center transition-transform active:scale-97"
                      >
                        <span className="tracking-wide">{key}</span>
                        <span className="font-sans text-[10px] font-medium opacity-85 truncate max-w-full">
                          {def.name.split(' ')[0]}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Parametric Rotations */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">Rotation Angle θ = {angle}°</span>
                      <div className="flex gap-1">
                        {[45, 90, 180, 270].map((a) => (
                          <button
                            key={a}
                            type="button"
                            onClick={() => setAngle(a)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                              angle === a
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {a}°
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={15}
                      value={angle}
                      onChange={(e) => setAngle(+e.target.value)}
                      className="w-full accent-indigo-600"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      {['Rx', 'Ry', 'Rz'].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => rot(g)}
                          className="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-indigo-400 text-xs font-bold cursor-pointer"
                        >
                          {g}({angle}°)
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2-Qubit Entangling Gates */}
                  {n >= 2 && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold">2-Qubit Gates</span>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={control}
                            onChange={(e) => setControl(+e.target.value)}
                            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
                          >
                            {bits.map((_, i) => (
                              <option key={i} value={i}>
                                Ctrl q{i}
                              </option>
                            ))}
                          </select>
                          <span>→</span>
                          <select
                            value={target}
                            onChange={(e) => setTarget(+e.target.value)}
                            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
                          >
                            {bits.map((_, i) => (
                              <option key={i} value={i}>
                                Tgt q{i}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {['CNOT', 'CZ', 'SWAP'].map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => two(g)}
                            className="py-2 px-3 rounded-xl border border-orange-200 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/30 hover:border-orange-400 text-orange-700 dark:text-orange-300 text-xs font-extrabold cursor-pointer"
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                {/* Measurement & Shots */}
                <section className="pt-6 border-t border-slate-200/70 dark:border-slate-800/70 space-y-4">
                  <h2 className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-[0.08em]">
                    5. Measurement &amp; Born Probabilities
                  </h2>

                  <div className="space-y-2.5">
                    {probs.map((p, i) => (
                      <div key={i} className="space-y-1">
                        <div className="flex justify-between text-xs font-mono tabular-nums">
                          <span className="font-bold">|{basis(i, n)}⟩</span>
                          <span>{(p * 100).toFixed(1)}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-orange-500 transition-all duration-300"
                            style={{ width: `${p * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => measure(1)}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Measure (Collapse)
                    </button>
                    <button
                      type="button"
                      onClick={() => measure(100)}
                      className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      100 Shots
                    </button>
                    <button
                      type="button"
                      onClick={() => measure(1000)}
                      className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                    >
                      1000 Shots
                    </button>
                  </div>

                  {measured && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      Last Measurement Result: <span className="font-mono text-sm">|{measured}⟩</span>
                    </div>
                  )}

                  {totalShots > 0 && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs space-y-1">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-sans font-bold">
                        Shot Histogram ({totalShots} total)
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
                </section>
              </div>
            </div>

            {/* Bottom Inspector Tabs: State Vector / Density Matrix / Missions */}
            <section className="pt-6 border-t border-slate-200/70 dark:border-slate-800/70 space-y-4">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                {[
                  { id: 'state' as const, label: 'State Vector & Interference' },
                  { id: 'density' as const, label: 'Reduced Density & Entropy' },
                  { id: 'challenges' as const, label: `Guided Missions (${completedCount}/4)` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveInspectorTab(tab.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                      activeInspectorTab === tab.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeInspectorTab === 'state' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
                        {['Basis', 'Amplitude α', '|α|', 'Phase ∠α', 'P = |α|²', 'Interference Re(α)'].map((h) => (
                          <th key={h} className="p-2.5 border border-slate-200 dark:border-slate-800 text-left font-bold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {state.map((a, i) => {
                        const mag = Math.hypot(a.re, a.im);
                        const ph = mag > 1e-9 ? (Math.atan2(a.im, a.re) * 180) / Math.PI : 0;
                        return (
                          <tr
                            key={i}
                            className={`font-mono ${mag < 0.0005 ? 'opacity-45' : ''}`}
                          >
                            <td className="p-2.5 border border-slate-200 dark:border-slate-800 font-bold">
                              |{basis(i, n)}⟩
                            </td>
                            <td className="p-2.5 border border-slate-200 dark:border-slate-800">{fmtC(a)}</td>
                            <td className="p-2.5 border border-slate-200 dark:border-slate-800">{fmt(mag)}</td>
                            <td className="p-2.5 border border-slate-200 dark:border-slate-800">{fmt(ph, 0)}°</td>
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

              {activeInspectorTab === 'density' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
                        {['Qubit', '⟨X⟩', '⟨Y⟩', '⟨Z⟩', 'Purity Tr(ρ²)', 'Entropy S (bits)', 'Reduced ρ diag'].map(
                          (h) => (
                            <th key={h} className="p-2.5 border border-slate-200 dark:border-slate-800 text-left font-bold">
                              {h}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {reds.map((r, i) => (
                        <tr key={i} className="font-mono">
                          <td className="p-2.5 border border-slate-200 dark:border-slate-800 font-bold">q{i}</td>
                          <td className="p-2.5 border border-slate-200 dark:border-slate-800">{fmt(r.vec[0])}</td>
                          <td className="p-2.5 border border-slate-200 dark:border-slate-800">{fmt(r.vec[1])}</td>
                          <td className="p-2.5 border border-slate-200 dark:border-slate-800">{fmt(r.vec[2])}</td>
                          <td className="p-2.5 border border-slate-200 dark:border-slate-800">{fmt(r.purity)}</td>
                          <td className="p-2.5 border border-slate-200 dark:border-slate-800">{fmt(r.entropy)}</td>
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
                  {CHALLENGES.map((ch) => (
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
                          <span className="text-amber-600 dark:text-amber-400">+{ch.pts} XP</span>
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
            </section>
          </>
        )}

        {/* Execution Log */}
        <section className="pt-6 border-t border-slate-200/70 dark:border-slate-800/70 space-y-2.5">
          <h2 className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
            Execution &amp; State Log
          </h2>
          <div className="space-y-1 font-mono text-xs">
            {log.map((l, i) => (
              <div key={i} className={i === 0 ? 'text-indigo-600 dark:text-cyan-400 font-semibold' : 'text-slate-500 dark:text-slate-400'}>
                {i === 0 ? '▶ ' : '• '}
                {l}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default QuantumLab;
