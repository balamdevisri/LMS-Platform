import { add, conj, mul } from './complex.ts';
import type { C, Step } from './types.ts';

export type SharedCircuit = {
  bits: number[];
  steps: Step[];
};

export function encodeCircuitParam(bits: number[], steps: Step[]): string {
  const payload = JSON.stringify({ b: bits, s: steps });
  const bytes = new TextEncoder().encode(payload);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const ALLOWED_GATES = new Set([
  'H', 'X', 'Y', 'Z', 'S', 'T', 'Rx', 'Ry', 'Rz',
  'CNOT', 'CZ', 'SWAP', 'CU1', 'CCX',
]);
const MAX_SHARED_STEPS = 200;
const MAX_PARAM_LENGTH = 20000;

function validIndex(value: unknown, qubits: number): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < qubits;
}

function sanitizeStep(raw: unknown, qubits: number): Step | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (typeof s.gate !== 'string' || !ALLOWED_GATES.has(s.gate)) return null;
  const step: Step = {
    label: typeof s.label === 'string' ? s.label.slice(0, 80) : s.gate,
    gate: s.gate,
  };
  for (const key of ['q', 'a', 'b', 'c'] as const) {
    if (s[key] !== undefined) {
      if (!validIndex(s[key], qubits)) return null;
      step[key] = s[key] as number;
    }
  }
  if (s.deg !== undefined) {
    if (typeof s.deg !== 'number' || !Number.isFinite(s.deg) || Math.abs(s.deg) > 720) return null;
    step.deg = s.deg;
  }
  return step;
}

export function decodeCircuitParam(param: string): SharedCircuit | null {
  try {
    if (!param || param.length > MAX_PARAM_LENGTH) return null;
    const padded = param.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { b?: unknown; s?: unknown };
    if (!Array.isArray(parsed.b) || !Array.isArray(parsed.s)) return null;
    if (parsed.b.length < 1 || parsed.b.length > 5) return null;
    if (parsed.s.length > MAX_SHARED_STEPS) return null;
    const bits = parsed.b.map((x) => (x === 1 ? 1 : 0));
    const steps: Step[] = [];
    for (const raw of parsed.s) {
      const step = sanitizeStep(raw, bits.length);
      if (!step) return null;
      steps.push(step);
    }
    return { bits, steps };
  } catch {
    return null;
  }
}

export function stateFidelity(a: C[], b: C[]): number {
  if (a.length !== b.length) return 0;
  let inner = { re: 0, im: 0 };
  for (let i = 0; i < a.length; i++) {
    inner = add(inner, mul(conj(a[i]), b[i]));
  }
  return Math.min(1, inner.re * inner.re + inner.im * inner.im);
}
