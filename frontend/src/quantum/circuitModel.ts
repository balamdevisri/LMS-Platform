import type { Step } from './types.ts';

export const MAX_STEPS = 200;
export const MAX_REGISTER = 5;
const MAX_HISTORY = 60;
/** The AI lab assistant reads the open circuit from here. */
export const ACTIVE_CIRCUIT_KEY = 'kq_quantum_active_circuit';

type Operand = 'q' | 'a' | 'b' | 'c';

const SINGLE = ['H', 'X', 'Y', 'Z', 'S', 'T', 'Sdg', 'Tdg', 'Rx', 'Ry', 'Rz'];
const DOUBLE = ['CNOT', 'CZ', 'CU1', 'SWAP'];

/** Which qubit fields a gate needs, or null for an unknown gate. */
export function gateOperands(gate: string): Operand[] | null {
  if (SINGLE.includes(gate)) return ['q'];
  if (DOUBLE.includes(gate)) return ['a', 'b'];
  if (gate === 'CCX') return ['a', 'b', 'c'];
  return null;
}

export const isParametric = (gate: string): boolean => ['Rx', 'Ry', 'Rz', 'CU1'].includes(gate);

export const stepQubits = (s: Step): number[] =>
  [s.q, s.a, s.b, s.c].filter((q): q is number => q !== undefined);

export function stepLabel(s: Step): string {
  const name = ({ Sdg: 'S†', Tdg: 'T†' } as Record<string, string>)[s.gate] ?? s.gate;
  const withAngle = isParametric(s.gate) ? `${name}(${s.deg ?? 90}°)` : name;
  if (s.gate === 'CCX') return `CCX q${s.a},q${s.b}→q${s.c}`;
  if (s.gate === 'SWAP') return `SWAP q${s.a}↔q${s.b}`;
  if (s.gate === 'CZ') return `CZ q${s.a},q${s.b}`;
  if (s.a !== undefined) return `${withAngle} q${s.a}→q${s.b}`;
  return `${withAngle} q${s.q}`;
}

export const makeStep = (gate: string, qubits: number[], deg?: number): Step => {
  const step: Step = { label: '', gate };
  (gateOperands(gate) ?? []).forEach((key, i) => {
    step[key] = qubits[i];
  });
  if (isParametric(gate)) step.deg = deg ?? 90;
  step.label = stepLabel(step);
  return step;
};

export type CircuitDoc = { bits: number[]; steps: Step[] };

/** `cursor` is how many steps have run; the view always derives its state from it. */
export type CircuitState = CircuitDoc & {
  cursor: number;
  past: CircuitDoc[];
  future: CircuitDoc[];
};

export type CircuitAction =
  | { type: 'load'; doc: CircuitDoc; cursor?: number }
  | { type: 'add'; step: Step }
  | { type: 'remove'; index: number }
  | { type: 'move'; index: number; by: -1 | 1 }
  | { type: 'toggleBit'; qubit: number }
  | { type: 'addQubit' }
  | { type: 'removeQubit' }
  | { type: 'clear' }
  | { type: 'scrub'; cursor: number }
  | { type: 'undo' }
  | { type: 'redo' };

export const newCircuit = (doc: CircuitDoc, cursor = doc.steps.length): CircuitState => ({
  bits: doc.bits,
  steps: doc.steps,
  cursor,
  past: [],
  future: [],
});

const docOf = (s: CircuitState): CircuitDoc => ({ bits: s.bits, steps: s.steps });

const commit = (s: CircuitState, doc: CircuitDoc, cursor: number): CircuitState => ({
  ...doc,
  cursor,
  past: [...s.past, docOf(s)].slice(-MAX_HISTORY),
  future: [],
});

export function circuitReducer(s: CircuitState, action: CircuitAction): CircuitState {
  switch (action.type) {
    case 'load':
      return commit(s, action.doc, action.cursor ?? action.doc.steps.length);
    case 'add': {
      if (s.steps.length >= MAX_STEPS) return s;
      const steps = [...s.steps.slice(0, s.cursor), action.step, ...s.steps.slice(s.cursor)];
      return commit(s, { bits: s.bits, steps }, s.cursor + 1);
    }
    case 'remove': {
      if (!s.steps[action.index]) return s;
      const steps = s.steps.filter((_, i) => i !== action.index);
      return commit(s, { bits: s.bits, steps }, action.index < s.cursor ? s.cursor - 1 : s.cursor);
    }
    case 'move': {
      const to = action.index + action.by;
      if (!s.steps[action.index] || !s.steps[to]) return s;
      const steps = [...s.steps];
      [steps[action.index], steps[to]] = [steps[to], steps[action.index]];
      return commit(s, { bits: s.bits, steps }, Math.max(s.cursor, to + 1));
    }
    case 'toggleBit':
      return commit(
        s,
        { bits: s.bits.map((b, i) => (i === action.qubit ? 1 - b : b)), steps: s.steps },
        s.cursor
      );
    case 'addQubit':
      if (s.bits.length >= MAX_REGISTER) return s;
      return commit(s, { bits: [...s.bits, 0], steps: s.steps }, s.cursor);
    case 'removeQubit': {
      if (s.bits.length <= 1) return s;
      const gone = s.bits.length - 1;
      const keep = (step: Step) => !stepQubits(step).includes(gone);
      return commit(
        s,
        { bits: s.bits.slice(0, -1), steps: s.steps.filter(keep) },
        s.steps.slice(0, s.cursor).filter(keep).length
      );
    }
    case 'clear':
      return s.steps.length ? commit(s, { bits: s.bits, steps: [] }, 0) : s;
    case 'scrub':
      return { ...s, cursor: Math.max(0, Math.min(s.steps.length, action.cursor)) };
    case 'undo': {
      const previous = s.past.at(-1);
      if (!previous) return s;
      return {
        ...previous,
        cursor: previous.steps.length,
        past: s.past.slice(0, -1),
        future: [docOf(s), ...s.future],
      };
    }
    case 'redo': {
      const [next, ...future] = s.future;
      if (!next) return s;
      return { ...next, cursor: next.steps.length, past: [...s.past, docOf(s)], future };
    }
  }
}
