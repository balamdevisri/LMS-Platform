import { makeStep } from './circuitModel.ts';
import { replaySteps } from './engine.ts';
import { stateFidelity } from './share.ts';
import type { Step } from './types.ts';

export interface Challenge {
  id: string;
  title: string;
  goal: string;
  targetLabel: string;
  /** Gates in our own solution. */
  par: number;
  bits: number[];
  solution: Step[];
  hint: string;
  /** When set, only these gates count. */
  allowed?: string[];
}

export const CHALLENGES: Challenge[] = [
  {
    id: 'par-minus',
    title: 'Reach the |−⟩ state',
    goal: 'Make an equal superposition whose two amplitudes have opposite signs.',
    targetLabel: '(|0⟩ − |1⟩)/√2',
    par: 2,
    bits: [0],
    solution: [makeStep('H', [0]), makeStep('Z', [0])],
    hint: 'H makes both amplitudes equal. Which gate flips only the sign of |1⟩?',
  },
  {
    id: 'par-plus-i',
    title: 'Point along +Y',
    goal: 'Turn the Bloch arrow so that it points at |+i⟩.',
    targetLabel: '(|0⟩ + i|1⟩)/√2',
    par: 2,
    bits: [0],
    solution: [makeStep('H', [0]), makeStep('S', [0])],
    hint: 'H takes you to +X. You then need a quarter turn around the Z axis.',
  },
  {
    id: 'flip-without-x',
    title: 'Flip without X',
    goal: 'Turn |0⟩ into |1⟩ using only H and Z.',
    targetLabel: '|1⟩',
    par: 3,
    bits: [0],
    solution: [makeStep('H', [0]), makeStep('Z', [0]), makeStep('H', [0])],
    hint: 'Change the phase while the qubit is in superposition, then interfere it back.',
    allowed: ['H', 'Z'],
  },
  {
    id: 'par-bell',
    title: 'Build a Bell pair',
    goal: 'Entangle two qubits so that they always give the same result.',
    targetLabel: '(|00⟩ + |11⟩)/√2',
    par: 2,
    bits: [0, 0],
    solution: [makeStep('H', [0]), makeStep('CNOT', [0, 1])],
    hint: 'Put one qubit in superposition, then let it control a flip of the other.',
  },
  {
    id: 'singlet',
    title: 'Build the singlet state',
    goal: 'Entangle two qubits so that they always give opposite results, with a minus sign.',
    targetLabel: '(|01⟩ − |10⟩)/√2',
    par: 4,
    bits: [0, 0],
    solution: [makeStep('X', [0]), makeStep('H', [0]), makeStep('X', [1]), makeStep('CNOT', [0, 1])],
    hint: 'Start from a Bell pair. Flip one qubit before the CNOT, and start the control from |1⟩.',
  },
  {
    id: 'ghz-3',
    title: 'Entangle three qubits',
    goal: 'Make the GHZ state, where all three qubits agree.',
    targetLabel: '(|000⟩ + |111⟩)/√2',
    par: 3,
    bits: [0, 0, 0],
    solution: [makeStep('H', [0]), makeStep('CNOT', [0, 1]), makeStep('CNOT', [1, 2])],
    hint: 'Build a Bell pair first, then extend it to the third qubit.',
  },
];

export const challengeTarget = (ch: Challenge) => replaySteps(ch.bits, ch.solution);

/** How close the circuit is, and whether it counts as solved. */
export function checkChallenge(ch: Challenge, bits: number[], steps: Step[]) {
  const sameStart = bits.length === ch.bits.length && bits.every((b, i) => b === ch.bits[i]);
  const fidelity =
    bits.length === ch.bits.length
      ? stateFidelity(replaySteps(bits, steps), challengeTarget(ch))
      : 0;
  const badGate = ch.allowed ? steps.find((s) => !ch.allowed!.includes(s.gate)) : undefined;
  return {
    fidelity,
    sameStart,
    badGate: badGate?.gate,
    solved: sameStart && !badGate && fidelity > 0.999,
  };
}
