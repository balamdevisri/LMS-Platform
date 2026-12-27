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

export function decodeCircuitParam(param: string): SharedCircuit | null {
  try {
    const padded = param.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { b?: unknown; s?: unknown };
    if (!Array.isArray(parsed.b) || !Array.isArray(parsed.s)) return null;
    if (parsed.b.length < 1 || parsed.b.length > 5) return null;
    const bits = parsed.b.map((x) => (x === 1 ? 1 : 0));
    return { bits, steps: parsed.s as Step[] };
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
