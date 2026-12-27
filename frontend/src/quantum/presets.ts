import { abs2 } from './complex.ts';
import type { C, LessonDef, MissionDef, PresetConfig } from './types.ts';

export const PRESETS: PresetConfig[] = [
  {
    id: 'bell',
    label: 'Bell State',
    bs: [0, 0],
    seq: [
      { label: 'H q0', gate: 'H', q: 0 },
      { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
    ],
    note: 'Bell state |Φ+⟩ = (|00⟩+|11⟩)/√2 — maximal 2-qubit entanglement.',
  },
  {
    id: 'ghz',
    label: 'GHZ (3Q)',
    bs: [0, 0, 0],
    seq: [
      { label: 'H q0', gate: 'H', q: 0 },
      { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
      { label: 'CNOT q0→q2', gate: 'CNOT', a: 0, b: 2 },
    ],
    note: 'GHZ state (|000⟩+|111⟩)/√2 — 3-qubit entanglement.',
  },
  {
    id: 'interf',
    label: 'Interference',
    bs: [0],
    seq: [
      { label: 'H q0', gate: 'H', q: 0 },
      { label: 'Z q0', gate: 'Z', q: 0 },
      { label: 'H q0', gate: 'H', q: 0 },
    ],
    note: 'Quantum Interference: H→Z→H maps |0⟩ → |1⟩ via phase inversion.',
  },
  {
    id: 'phase',
    label: 'Phase +Y',
    bs: [0],
    seq: [
      { label: 'H q0', gate: 'H', q: 0 },
      { label: 'S q0', gate: 'S', q: 0 },
    ],
    note: 'Phase state (|0⟩+i|1⟩)/√2 — Bloch vector points along +Y.',
  },
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'super',
    title: 'Create Superposition',
    pts: 10,
    hint: 'Convert to qubits and apply H gate to q0.',
  },
  {
    id: 'phase',
    title: 'Phase Interference',
    pts: 15,
    hint: 'Apply X then H, or H then Z to create negative amplitude.',
  },
  {
    id: 'bell',
    title: 'Bell Entanglement (2 Qubits)',
    pts: 25,
    hint: 'Use 2 qubits: H on q0, then CNOT q0→q1.',
  },
  {
    id: 'ghz',
    title: 'GHZ State (3 Qubits)',
    pts: 40,
    hint: 'Use 3 qubits: H on q0, CNOT q0→q1, then CNOT q0→q2.',
  },
];

export function evaluateMissions(state: C[], n: number): string[] {
  const unlocked: string[] = [];
  const p = state.map(abs2);
  if (n >= 1 && p.some((x) => Math.abs(x - 0.5) < 0.01) && p.filter((x) => x > 0.01).length === 2) {
    unlocked.push('super');
  }
  if (n === 2 && Math.abs(p[0] - 0.5) < 0.01 && Math.abs(p[3] - 0.5) < 0.01) {
    unlocked.push('bell');
  }
  if (n === 3 && Math.abs(p[0] - 0.5) < 0.01 && Math.abs(p[7] - 0.5) < 0.01) {
    unlocked.push('ghz');
  }
  if (state.some((a) => a.re < -0.1)) {
    unlocked.push('phase');
  }
  return unlocked;
}

export const LESSONS: LessonDef[] = [
  {
    id: 'deutsch-jozsa',
    title: 'Deutsch–Jozsa (Balanced Oracle)',
    subtitle: 'Distinguish a balanced function from a constant one in a single oracle query.',
    qubits: 2,
    initialBits: [0, 1],
    steps: [
      {
        title: 'Prepare Superposition & Ancilla',
        explanation: 'Put input q0 into |+⟩ and ancilla q1 into |−⟩ using Hadamard gates.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
      {
        title: 'Set Ancilla Phase',
        explanation: 'Hadamard on q1 (initialized to |1⟩) creates |−⟩ for phase kickback.',
        step: { label: 'H q1', gate: 'H', q: 1 },
      },
      {
        title: 'Balanced Oracle (CNOT)',
        explanation: 'The balanced oracle f(x)=x kicks back a −1 phase onto |1⟩ of q0.',
        step: { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
      },
      {
        title: 'Interference Readout',
        explanation: 'Final Hadamard on q0 interferes amplitudes so q0 collapses to |1⟩ (balanced).',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
    ],
  },
  {
    id: 'grover-2q',
    title: 'Grover Search (2 Qubits, Target |11⟩)',
    subtitle: 'Amplify the |11⟩ target amplitude to 100% probability in one iteration.',
    qubits: 2,
    initialBits: [0, 0],
    steps: [
      {
        title: 'Uniform Superposition (q0)',
        explanation: 'Put q0 into equal superposition.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
      {
        title: 'Uniform Superposition (q1)',
        explanation: 'Put q1 into equal superposition over all 4 basis states.',
        step: { label: 'H q1', gate: 'H', q: 1 },
      },
      {
        title: 'Oracle Marks |11⟩',
        explanation: 'CZ flips the phase of |11⟩ only.',
        step: { label: 'CZ q0,q1', gate: 'CZ', a: 0, b: 1 },
      },
      {
        title: 'Diffusion: H on q0 & q1',
        explanation: 'Begin inversion about the mean.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
      {
        title: 'Diffusion: H on q1',
        explanation: 'Rotate q1 back into computational basis.',
        step: { label: 'H q1', gate: 'H', q: 1 },
      },
      {
        title: 'Diffusion: Z on q0',
        explanation: 'Flip phase around |00⟩ (part 1).',
        step: { label: 'Z q0', gate: 'Z', q: 0 },
      },
      {
        title: 'Diffusion: Z on q1',
        explanation: 'Flip phase around |00⟩ (part 2).',
        step: { label: 'Z q1', gate: 'Z', q: 1 },
      },
      {
        title: 'Diffusion: CZ q0,q1',
        explanation: 'Complete conditional phase shift.',
        step: { label: 'CZ q0,q1', gate: 'CZ', a: 0, b: 1 },
      },
      {
        title: 'Final H q0',
        explanation: 'Return q0 to computational basis.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
      {
        title: 'Final H q1',
        explanation: 'Target |11⟩ now has 100% probability!',
        step: { label: 'H q1', gate: 'H', q: 1 },
      },
    ],
  },
  {
    id: 'teleportation',
    title: 'Quantum Teleportation (Deferred Measurement)',
    subtitle: 'Transfer an arbitrary qubit state from q0 to q2 using entanglement.',
    qubits: 3,
    initialBits: [0, 0, 0],
    steps: [
      {
        title: 'Prepare Message State on q0',
        explanation: 'Create a non-trivial state on q0 (Ry 60°) to teleport.',
        step: { label: 'Ry(60°) q0', gate: 'Ry', q: 0, deg: 60 },
      },
      {
        title: 'Create Bell Pair (q1, q2)',
        explanation: 'Apply Hadamard to q1.',
        step: { label: 'H q1', gate: 'H', q: 1 },
      },
      {
        title: 'Entangle q1 → q2',
        explanation: 'CNOT entangles Alice (q1) and Bob (q2).',
        step: { label: 'CNOT q1→q2', gate: 'CNOT', a: 1, b: 2 },
      },
      {
        title: 'Bell Measurement Coupling (q0→q1)',
        explanation: 'Entangle message qubit q0 with Alice’s half q1.',
        step: { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
      },
      {
        title: 'Rotate q0 to X Basis',
        explanation: 'Apply H to q0.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
      {
        title: 'Deferred X Correction (q1→q2)',
        explanation: 'Coherent CNOT applies X correction on q2 when q1 is |1⟩.',
        step: { label: 'CNOT q1→q2', gate: 'CNOT', a: 1, b: 2 },
      },
      {
        title: 'Deferred Z Correction (q0→q2)',
        explanation: 'Coherent CZ applies Z correction on q2; q2 now holds Ry(60°)|0⟩!',
        step: { label: 'CZ q0,q2', gate: 'CZ', a: 0, b: 2 },
      },
    ],
  },
];
