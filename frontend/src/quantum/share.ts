import { add, conj, mul } from './complex.ts';
import { gateOperands, isParametric, MAX_STEPS, stepLabel } from './circuitModel.ts';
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

const MAX_PARAM_LENGTH = 20000;

/** Rebuild a step from untrusted data; null if it could not run safely. */
function sanitizeStep(raw: unknown, qubits: number): Step | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (typeof s.gate !== 'string') return null;
  const keys = gateOperands(s.gate);
  if (!keys) return null;

  const step: Step = { label: '', gate: s.gate };
  const used = new Set<number>();
  for (const key of keys) {
    const q = s[key];
    if (!Number.isInteger(q) || (q as number) < 0 || (q as number) >= qubits) return null;
    if (used.has(q as number)) return null;
    used.add(q as number);
    step[key] = q as number;
  }
  if (isParametric(s.gate)) {
    const deg = s.deg ?? 90;
    if (typeof deg !== 'number' || !Number.isFinite(deg) || Math.abs(deg) > 720) return null;
    step.deg = deg;
  }
  step.label = stepLabel(step);
  return step;
}

/** Validate a circuit from a link, a file or a saved project. */
export function sanitizeCircuit(rawBits: unknown, rawSteps: unknown): SharedCircuit | null {
  if (!Array.isArray(rawBits) || !Array.isArray(rawSteps)) return null;
  if (rawBits.length < 1 || rawBits.length > 5 || rawSteps.length > MAX_STEPS) return null;
  const bits = rawBits.map((x) => (x === 1 ? 1 : 0));
  const steps: Step[] = [];
  for (const raw of rawSteps) {
    const step = sanitizeStep(raw, bits.length);
    if (!step) return null;
    steps.push(step);
  }
  return { bits, steps };
}

export function decodeCircuitParam(param: string): SharedCircuit | null {
  try {
    if (!param || param.length > MAX_PARAM_LENGTH) return null;
    const padded = param.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { b?: unknown; s?: unknown };
    return sanitizeCircuit(parsed.b, parsed.s);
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
