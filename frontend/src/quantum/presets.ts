import { makeStep } from './circuitModel.ts';
import type { LessonDef, PresetConfig } from './types.ts';

export const PRESETS: PresetConfig[] = [
  {
    id: 'bell',
    label: 'Bell State',
    bs: [0, 0],
    seq: [
      { label: 'H q0', gate: 'H', q: 0 },
      { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
    ],
    note: 'Bell state |Φ+⟩ = (|00⟩+|11⟩)/√2 — both qubits always agree, yet neither has a value of its own.',
  },
  {
    id: 'ghz',
    label: 'GHZ State',
    bs: [0, 0, 0],
    seq: [
      { label: 'H q0', gate: 'H', q: 0 },
      { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
      { label: 'CNOT q0→q2', gate: 'CNOT', a: 0, b: 2 },
    ],
    note: 'GHZ state (|000⟩+|111⟩)/√2 — all three qubits agree when measured.',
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
    note: 'H, Z, H turns |0⟩ into |1⟩. The Z only changes a sign, and interference makes that sign visible.',
  },
  {
    id: 'phase',
    label: 'Phase State',
    bs: [0],
    seq: [
      { label: 'H q0', gate: 'H', q: 0 },
      { label: 'S q0', gate: 'S', q: 0 },
    ],
    note: 'Phase state (|0⟩+i|1⟩)/√2 — still 50/50 when measured, but the Bloch arrow points along +Y.',
  },
  {
    id: 'uniform',
    label: 'All 8 States',
    bs: [0, 0, 0],
    seq: [makeStep('H', [0]), makeStep('H', [1]), makeStep('H', [2])],
    note: 'H on every qubit puts 3 qubits in all 8 basis states at once, 12.5% each. Most algorithms start here.',
  },
];

export const LESSONS: LessonDef[] = [
  {
    id: 'deutsch-jozsa',
    title: 'Deutsch–Jozsa (Balanced Oracle)',
    subtitle: 'Find out whether a function is balanced or constant by calling it once, not twice.',
    qubits: 2,
    initialBits: [0, 1],
    steps: [
      {
        title: 'Put the input in superposition',
        explanation: 'H on q0 lets the oracle see both inputs, 0 and 1, in one call.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
      {
        title: 'Prepare the helper qubit',
        explanation: 'q1 starts as |1⟩, so H turns it into |−⟩. Flipping |−⟩ only changes its sign, which is what makes the next step work.',
        step: { label: 'H q1', gate: 'H', q: 1 },
      },
      {
        title: 'Balanced Oracle (CNOT)',
        explanation: 'This oracle computes f(x) = x. Because q1 is |−⟩, the flip shows up as a minus sign on the |1⟩ part of q0. This is called phase kickback.',
        step: { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
      },
      {
        title: 'Interference Readout',
        explanation: 'H on q0 turns the sign into a definite answer. q0 is always 1, so f is balanced. A constant f would give 0.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
    ],
  },
  {
    id: 'grover-2q',
    title: 'Grover Search (2 Qubits, Target |11⟩)',
    subtitle: 'Search four items and find the marked one in a single round.',
    qubits: 2,
    initialBits: [0, 0],
    steps: [
      {
        title: 'Uniform Superposition (q0)',
        explanation: 'Start by giving every item the same chance. H on q0 covers the first bit.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
      {
        title: 'Uniform Superposition (q1)',
        explanation: 'H on q1 covers the second bit. All four items now have 25% each.',
        step: { label: 'H q1', gate: 'H', q: 1 },
      },
      {
        title: 'Oracle Marks |11⟩',
        explanation: 'CZ changes the sign of |11⟩ only. The probabilities look the same, but the answer is now marked.',
        step: { label: 'CZ q0,q1', gate: 'CZ', a: 0, b: 1 },
      },
      {
        title: 'Diffusion: H on q0',
        explanation: 'The next seven gates flip every amplitude around the average, which makes the marked one grow.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
      {
        title: 'Diffusion: H on q1',
        explanation: 'Do the same on q1.',
        step: { label: 'H q1', gate: 'H', q: 1 },
      },
      {
        title: 'Diffusion: Z on q0',
        explanation: 'Z on both qubits and then CZ changes the sign of everything except |00⟩.',
        step: { label: 'Z q0', gate: 'Z', q: 0 },
      },
      {
        title: 'Diffusion: Z on q1',
        explanation: 'Second part of that sign change.',
        step: { label: 'Z q1', gate: 'Z', q: 1 },
      },
      {
        title: 'Diffusion: CZ q0,q1',
        explanation: 'Last part of that sign change.',
        step: { label: 'CZ q0,q1', gate: 'CZ', a: 0, b: 1 },
      },
      {
        title: 'Final H q0',
        explanation: 'Turn the signs back into probabilities.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
      {
        title: 'Final H q1',
        explanation: '|11⟩ now has 100% probability. An ordinary search needs more than two looks on average.',
        step: { label: 'H q1', gate: 'H', q: 1 },
      },
    ],
  },
  {
    id: 'teleportation',
    title: 'Quantum Teleportation (Deferred Measurement)',
    subtitle: 'Move an unknown state from q0 to q2 using an entangled pair.',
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
        explanation: 'Alice and Bob need a shared entangled pair. It starts with H on q1.',
        step: { label: 'H q1', gate: 'H', q: 1 },
      },
      {
        title: 'Entangle q1 → q2',
        explanation: 'CNOT entangles Alice (q1) and Bob (q2).',
        step: { label: 'CNOT q1→q2', gate: 'CNOT', a: 1, b: 2 },
      },
      {
        title: 'Bell Measurement Coupling (q0→q1)',
        explanation: 'Alice links her message qubit to her half of the pair.',
        step: { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
      },
      {
        title: 'Rotate q0 to X Basis',
        explanation: 'H on q0 finishes Alice’s Bell measurement. In a real experiment she now measures q0 and q1 and sends Bob two ordinary bits.',
        step: { label: 'H q0', gate: 'H', q: 0 },
      },
      {
        title: 'Deferred X Correction (q1→q2)',
        explanation: 'If Alice’s q1 bit is 1, Bob must apply X. A CNOT does the same job without measuring.',
        step: { label: 'CNOT q1→q2', gate: 'CNOT', a: 1, b: 2 },
      },
      {
        title: 'Deferred Z Correction (q0→q2)',
        explanation: 'If her q0 bit is 1, Bob applies Z. q2 now points 60° from |0⟩, exactly like the original message. Compare the Bloch spheres.',
        step: { label: 'CZ q0,q2', gate: 'CZ', a: 0, b: 2 },
      },
    ],
  },
  {
    id: 'superdense',
    title: 'Superdense Coding (Message 11)',
    subtitle: 'Send two ordinary bits by handing over a single qubit.',
    qubits: 2,
    initialBits: [0, 0],
    steps: [
      { title: 'Share a pair: H on q0', explanation: 'Alice and Bob prepare an entangled pair before any message exists.', step: makeStep('H', [0]) },
      { title: 'Share a pair: CNOT', explanation: 'Alice keeps q0 and Bob keeps q1.', step: makeStep('CNOT', [0, 1]) },
      { title: 'Alice encodes the second bit', explanation: 'To send 1 as the second bit, Alice applies X to her own qubit.', step: makeStep('X', [0]) },
      { title: 'Alice encodes the first bit', explanation: 'To send 1 as the first bit, she applies Z. Then she sends q0 to Bob.', step: makeStep('Z', [0]) },
      { title: 'Bob undoes the CNOT', explanation: 'Bob now holds both qubits and runs the pair preparation backwards.', step: makeStep('CNOT', [0, 1]) },
      { title: 'Bob undoes the H', explanation: 'Bob reads |11⟩ with certainty: two bits from one qubit sent.', step: makeStep('H', [0]) },
    ],
  },
  {
    id: 'bernstein-vazirani',
    title: 'Bernstein–Vazirani (Secret 101)',
    subtitle: 'Read a hidden 3-bit number with one question instead of three.',
    qubits: 4,
    initialBits: [0, 0, 0, 1],
    steps: [
      { title: 'Superpose input q0', explanation: 'The three input qubits go into superposition, so the oracle sees every input together.', step: makeStep('H', [0]) },
      { title: 'Superpose input q1', explanation: 'Second input qubit.', step: makeStep('H', [1]) },
      { title: 'Superpose input q2', explanation: 'Third input qubit.', step: makeStep('H', [2]) },
      { title: 'Prepare the helper', explanation: 'q3 becomes |−⟩ for phase kickback.', step: makeStep('H', [3]) },
      { title: 'Oracle: first secret bit is 1', explanation: 'The oracle has a CNOT for every 1 in the secret. The first bit is 1.', step: makeStep('CNOT', [0, 3]) },
      { title: 'Oracle: third secret bit is 1', explanation: 'The second bit is 0, so q1 has no CNOT. The third bit is 1.', step: makeStep('CNOT', [2, 3]) },
      { title: 'Interfere q0', explanation: 'The kicked-back sign becomes a definite 1.', step: makeStep('H', [0]) },
      { title: 'Interfere q1', explanation: 'No sign here, so q1 returns to 0.', step: makeStep('H', [1]) },
      { title: 'Interfere q2', explanation: 'q0 q1 q2 now read 101, the secret, every time.', step: makeStep('H', [2]) },
    ],
  },
  {
    id: 'qft-3',
    title: 'Quantum Fourier Transform (3 Qubits)',
    subtitle: 'Turn a number into a pattern of phases. Shor’s algorithm relies on this step.',
    qubits: 3,
    initialBits: [0, 0, 1],
    steps: [
      { title: 'H on q0', explanation: 'The input is |001⟩, the number 1. Start with the most significant qubit.', step: makeStep('H', [0]) },
      { title: 'Quarter-turn phase from q1', explanation: 'Each later qubit adds a smaller controlled phase. q1 is 0, so nothing changes yet.', step: makeStep('CU1', [1, 0], 90) },
      { title: 'Eighth-turn phase from q2', explanation: 'q2 is 1, so the |1⟩ part of q0 turns by 45°.', step: makeStep('CU1', [2, 0], 45) },
      { title: 'H on q1', explanation: 'Repeat the pattern for the next qubit.', step: makeStep('H', [1]) },
      { title: 'Quarter-turn phase from q2', explanation: 'The |1⟩ part of q1 turns by 90°.', step: makeStep('CU1', [2, 1], 90) },
      { title: 'H on q2', explanation: 'The last qubit needs only an H.', step: makeStep('H', [2]) },
      { title: 'Reverse the qubit order', explanation: 'All eight states have equal probability, and the phase grows by 45° from each state to the next. See the phase column in the state table.', step: makeStep('SWAP', [0, 2]) },
    ],
  },
];
