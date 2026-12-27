import { abs2, add, basis, bitAt, c, conj, fmtC, mul } from './complex.ts';
import { fractionalGateMatrix, GATES, rotGate } from './gates.ts';
import type { C, ReducedQubitState, Step } from './types.ts';

export const MIN_QUBITS = 1;
export const MAX_QUBITS = 5;

export function initialState(bits: number[]): C[] {
  const n = bits.length;
  const idx = parseInt(bits.join(''), 2);
  return Array.from({ length: 1 << n }, (_, i) => c(i === idx ? 1 : 0));
}

export function applyMatrix(state: C[], m: C[][], q: number, n: number): C[] {
  const out = state.map((x) => ({ ...x }));
  const stride = 1 << (n - 1 - q);
  for (let i = 0; i < state.length; i++) {
    if (bitAt(i, q, n) === 0) {
      const j = i | stride;
      const a = state[i];
      const b = state[j];
      out[i] = add(mul(m[0][0], a), mul(m[0][1], b));
      out[j] = add(mul(m[1][0], a), mul(m[1][1], b));
    }
  }
  return out;
}

export function applyTwo(
  state: C[],
  kind: string,
  a: number,
  b: number,
  n: number,
  deg = 90
): C[] {
  const out = state.map((x) => ({ ...x }));
  for (let i = 0; i < state.length; i++) {
    const ba = bitAt(i, a, n);
    const bb = bitAt(i, b, n);
    if (kind === 'CNOT' && ba === 1 && bb === 0) {
      const j = i | (1 << (n - 1 - b));
      out[i] = state[j];
      out[j] = state[i];
    } else if (kind === 'CZ' && ba === 1 && bb === 1) {
      out[i] = c(-state[i].re, -state[i].im);
    } else if (kind === 'CU1' && ba === 1 && bb === 1) {
      const rad = (deg * Math.PI) / 180;
      out[i] = mul(state[i], c(Math.cos(rad), Math.sin(rad)));
    } else if (kind === 'SWAP' && ba === 0 && bb === 1) {
      const j = (i | (1 << (n - 1 - a))) & ~(1 << (n - 1 - b));
      out[i] = state[j];
      out[j] = state[i];
    }
  }
  return out;
}

export function applyThree(
  state: C[],
  kind: string,
  a: number,
  b: number,
  target: number,
  n: number
): C[] {
  if (kind !== 'CCX') return state.map((x) => ({ ...x }));
  const out = state.map((x) => ({ ...x }));
  for (let i = 0; i < state.length; i++) {
    if (bitAt(i, a, n) === 1 && bitAt(i, b, n) === 1 && bitAt(i, target, n) === 0) {
      const j = i | (1 << (n - 1 - target));
      out[i] = state[j];
      out[j] = state[i];
    }
  }
  return out;
}

export function applyStep(state: C[], step: Step, n: number, t = 1): C[] {
  if (t <= 0) return state.map((x) => ({ ...x }));
  if (step.gate === 'CCX') {
    if (t < 1) {
      // Smoothly rotate target when both controls are 1 via controlled-Rx(pi * t)
      const rad = Math.PI * t;
      const co = Math.cos(rad / 2);
      const si = Math.sin(rad / 2);
      const out = state.map((x) => ({ ...x }));
      for (let i = 0; i < state.length; i++) {
        if (
          bitAt(i, step.a!, n) === 1 &&
          bitAt(i, step.b!, n) === 1 &&
          bitAt(i, step.c!, n) === 0
        ) {
          const j = i | (1 << (n - 1 - step.c!));
          const x0 = state[i];
          const x1 = state[j];
          out[i] = add(mul(c(co), x0), mul(c(0, -si), x1));
          out[j] = add(mul(c(0, -si), x0), mul(c(co), x1));
        }
      }
      return out;
    }
    return applyThree(state, 'CCX', step.a!, step.b!, step.c!, n);
  }
  if (step.gate === 'CNOT' || step.gate === 'CZ' || step.gate === 'SWAP' || step.gate === 'CU1') {
    if (step.gate === 'CU1') {
      return applyTwo(state, 'CU1', step.a!, step.b!, n, (step.deg ?? 90) * t);
    }
    if (t < 1 && step.gate === 'CNOT') {
      const rad = Math.PI * t;
      const co = Math.cos(rad / 2);
      const si = Math.sin(rad / 2);
      const out = state.map((x) => ({ ...x }));
      for (let i = 0; i < state.length; i++) {
        if (bitAt(i, step.a!, n) === 1 && bitAt(i, step.b!, n) === 0) {
          const j = i | (1 << (n - 1 - step.b!));
          const x0 = state[i];
          const x1 = state[j];
          out[i] = add(mul(c(co), x0), mul(c(0, -si), x1));
          out[j] = add(mul(c(0, -si), x0), mul(c(co), x1));
        }
      }
      return out;
    }
    if (t < 1 && step.gate === 'CZ') {
      return applyTwo(state, 'CU1', step.a!, step.b!, n, 180 * t);
    }
    return applyTwo(state, step.gate, step.a!, step.b!, n, step.deg);
  }
  const m =
    t < 1
      ? fractionalGateMatrix(step.gate, t, step.deg ?? 90)
      : (GATES[step.gate] || rotGate(step.gate, step.deg ?? 90)).m;
  return applyMatrix(state, m, step.q!, n);
}

export function replaySteps(bits: number[], steps: Step[], upTo = steps.length): C[] {
  const n = bits.length;
  const limit = Math.max(0, Math.min(steps.length, upTo));
  let st = initialState(bits);
  for (let i = 0; i < limit; i++) {
    st = applyStep(st, steps[i], n, 1);
  }
  return st;
}

export function probabilities(state: C[]): number[] {
  return state.map(abs2);
}

export function normalizationSum(state: C[]): number {
  return state.reduce((sum, amp) => sum + abs2(amp), 0);
}

export function reducedDensity(state: C[], q: number, n: number): ReducedQubitState {
  let r00 = 0;
  let r11 = 0;
  let r01 = c();
  const stride = 1 << (n - 1 - q);
  for (let i = 0; i < state.length; i++) {
    if (bitAt(i, q, n) === 0) {
      r00 += abs2(state[i]);
      const j = i | stride;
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

export function concurrence(state: C[], n: number): number | null {
  if (n !== 2) return null;
  const yy = applyMatrix(applyMatrix(state.map(conj), GATES.Y.m, 0, n), GATES.Y.m, 1, n);
  let s = c();
  for (let i = 0; i < 4; i++) s = add(s, mul(conj(state[i]), yy[i]));
  return Math.min(1, Math.hypot(s.re, s.im));
}

export function formatDirac(state: C[] | null, n: number): string {
  if (!state) return '—';
  const terms = state
    .map((a, i) => (Math.hypot(a.re, a.im) > 0.0005 ? `(${fmtC(a)})|${basis(i, n)}⟩` : null))
    .filter(Boolean);
  return terms.length ? `|ψ⟩ = ${terms.join(' + ')}` : '|ψ⟩ = 0';
}

export function sampleShots(
  probs: number[],
  n: number,
  count: number,
  rng: () => number = Math.random
): { counts: Record<string, number>; last: string } {
  const counts: Record<string, number> = {};
  let last = basis(0, n);
  for (let s = 0; s < count; s++) {
    let r = rng();
    let i = 0;
    while (i < probs.length - 1 && r > probs[i]) {
      r -= probs[i];
      i++;
    }
    last = basis(i, n);
    counts[last] = (counts[last] || 0) + 1;
  }
  return { counts, last };
}

export function collapseToBasis(state: C[], basisStr: string): C[] {
  const idx = parseInt(basisStr, 2);
  return state.map((_, i) => c(i === idx ? 1 : 0));
}

export function toOpenQasm(n: number, bits: number[], steps: Step[]): string {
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
    if (s.gate === 'CNOT') {
      lines.push(`cx q[${s.a}],q[${s.b}];`);
    } else if (s.gate === 'CZ') {
      lines.push(`cz q[${s.a}],q[${s.b}];`);
    } else if (s.gate === 'CU1') {
      const rad = (((s.deg ?? 90) * Math.PI) / 180).toFixed(4);
      lines.push(`cu1(${rad}) q[${s.a}],q[${s.b}];`);
    } else if (s.gate === 'SWAP') {
      lines.push(`cx q[${s.a}],q[${s.b}];`);
      lines.push(`cx q[${s.b}],q[${s.a}];`);
      lines.push(`cx q[${s.a}],q[${s.b}];`);
    } else if (s.gate === 'CCX') {
      lines.push(`ccx q[${s.a}],q[${s.b}],q[${s.c}];`);
    } else if (s.gate === 'Rx' || s.gate === 'Ry' || s.gate === 'Rz') {
      const rad = (((s.deg ?? 0) * Math.PI) / 180).toFixed(4);
      lines.push(`${s.gate.toLowerCase()}(${rad}) q[${s.q}];`);
    } else {
      lines.push(`${s.gate.toLowerCase()} q[${s.q}];`);
    }
  }
  lines.push('measure q -> c;');
  return lines.join('\n');
}
