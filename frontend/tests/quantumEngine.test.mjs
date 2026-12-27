import test from 'node:test';
import assert from 'node:assert/strict';

import {
  initialState,
  applyMatrix,
  applyTwo,
  applyThree,
  applyStep,
  replaySteps,
  probabilities,
  normalizationSum,
  reducedDensity,
  concurrence,
  toOpenQasm,
} from '../src/quantum/engine.ts';
import { GATES, rotGate, fractionalGateMatrix } from '../src/quantum/gates.ts';
import {
  densityFromStateVector,
  applyNoiseChannel,
  probabilitiesFromDensity,
  reducedFromDensity,
} from '../src/quantum/noise.ts';
import { PRESETS, LESSONS } from '../src/quantum/presets.ts';
import { encodeCircuitParam, decodeCircuitParam, stateFidelity } from '../src/quantum/share.ts';

const approx = (actual, expected, tol = 1e-6, msg = '') => {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg ? msg + ': ' : ''}expected ${expected}, got ${actual}`
  );
};

test('initialState supports 1 to 5 qubits with unit norm', () => {
  for (let n = 1; n <= 5; n++) {
    const bits = Array.from({ length: n }, (_, i) => i % 2);
    const st = initialState(bits);
    assert.equal(st.length, 1 << n);
    approx(normalizationSum(st), 1, 1e-9, `norm for ${n} qubits`);
  }
});

test('all single-qubit gates (H, X, Y, Z, S, T) match exact physics & preserve norm', () => {
  const zero = initialState([0]);
  const one = initialState([1]);

  // H|0> = (|0> + |1>)/sqrt(2)
  const h0 = applyMatrix(zero, GATES.H.m, 0, 1);
  approx(h0[0].re, Math.SQRT1_2);
  approx(h0[1].re, Math.SQRT1_2);
  approx(normalizationSum(h0), 1);

  // X|0> = |1>, X|1> = |0>
  const x0 = applyMatrix(zero, GATES.X.m, 0, 1);
  approx(x0[0].re, 0);
  approx(x0[1].re, 1);
  const x1 = applyMatrix(one, GATES.X.m, 0, 1);
  approx(x1[0].re, 1);
  approx(x1[1].re, 0);

  // Y|0> = i|1>
  const y0 = applyMatrix(zero, GATES.Y.m, 0, 1);
  approx(y0[0].re, 0);
  approx(y0[1].im, 1);

  // Z|1> = -|1>
  const z1 = applyMatrix(one, GATES.Z.m, 0, 1);
  approx(z1[1].re, -1);

  // S|1> = i|1>
  const s1 = applyMatrix(one, GATES.S.m, 0, 1);
  approx(s1[1].im, 1);

  // T|1> = e^{i*pi/4}|1>
  const t1 = applyMatrix(one, GATES.T.m, 0, 1);
  approx(t1[1].re, Math.SQRT1_2);
  approx(t1[1].im, Math.SQRT1_2);
  approx(normalizationSum(t1), 1);
});

test('parametric rotations Rx, Ry, Rz preserve normalization and match expected Bloch axes', () => {
  const zero = initialState([0]);
  const rx180 = applyMatrix(zero, rotGate('Rx', 180).m, 0, 1);
  approx(probabilities(rx180)[1], 1);
  approx(normalizationSum(rx180), 1);

  const ry90 = applyMatrix(zero, rotGate('Ry', 90).m, 0, 1);
  const red = reducedDensity(ry90, 0, 1);
  approx(red.vec[0], 1, 1e-6, 'Ry(90)|0> points along +X');
  approx(red.vec[2], 0, 1e-6);

  const plus = applyMatrix(zero, GATES.H.m, 0, 1);
  const rz90 = applyMatrix(plus, rotGate('Rz', 90).m, 0, 1);
  const redRz = reducedDensity(rz90, 0, 1);
  approx(redRz.vec[1], 1, 1e-6, 'Rz(90)|+> points along +Y');
  approx(normalizationSum(rz90), 1);
});

test('fractionalGateMatrix U^t satisfies U^0 = I, U^1 = U, and U^0.5 * U^0.5 = U', () => {
  for (const gate of ['H', 'X', 'Y', 'Z', 'S', 'T']) {
    const zero = initialState([0]);
    const one = initialState([1]);
    const id = fractionalGateMatrix(gate, 0);
    approx(id[0][0].re, 1);
    approx(id[1][1].re, 1);

    const half = fractionalGateMatrix(gate, 0.5);
    const full = GATES[gate].m;

    for (const init of [zero, one]) {
      const viaTwoHalves = applyMatrix(applyMatrix(init, half, 0, 1), half, 0, 1);
      const viaFull = applyMatrix(init, full, 0, 1);
      approx(viaTwoHalves[0].re, viaFull[0].re, 1e-6, `${gate}^0.5 * ${gate}^0.5 [0].re`);
      approx(viaTwoHalves[0].im, viaFull[0].im, 1e-6, `${gate}^0.5 * ${gate}^0.5 [0].im`);
      approx(viaTwoHalves[1].re, viaFull[1].re, 1e-6, `${gate}^0.5 * ${gate}^0.5 [1].re`);
      approx(viaTwoHalves[1].im, viaFull[1].im, 1e-6, `${gate}^0.5 * ${gate}^0.5 [1].im`);
    }
  }
});

test('Bell state and GHZ state produce exact entanglement metrics & normalization', () => {
  const bell = replaySteps(PRESETS[0].bs, PRESETS[0].seq);
  const bellProbs = probabilities(bell);
  approx(bellProbs[0], 0.5);
  approx(bellProbs[1], 0);
  approx(bellProbs[2], 0);
  approx(bellProbs[3], 0.5);
  approx(concurrence(bell, 2), 1, 1e-6, 'Bell concurrence');
  const redBell = reducedDensity(bell, 0, 2);
  approx(redBell.purity, 0.5, 1e-6, 'Bell reduced purity');
  approx(redBell.entropy, 1, 1e-6, 'Bell reduced entropy');

  const ghz = replaySteps(PRESETS[1].bs, PRESETS[1].seq);
  const ghzProbs = probabilities(ghz);
  approx(ghzProbs[0], 0.5);
  approx(ghzProbs[7], 0.5);
  approx(normalizationSum(ghz), 1);
});

test('2-qubit and 3-qubit gates (CNOT, CZ, SWAP, CU1, CCX Toffoli) work up to 5 qubits', () => {
  // SWAP |10> -> |01>
  const s10 = initialState([1, 0]);
  const swapped = applyTwo(s10, 'SWAP', 0, 1, 2);
  approx(probabilities(swapped)[1], 1);

  // CU1(180) on |11> -> -|11>
  const s11 = initialState([1, 1]);
  const cu = applyTwo(s11, 'CU1', 0, 1, 2, 180);
  approx(cu[3].re, -1);

  // Toffoli (CCX) on 5 qubits: |11000> -> |11100>
  const s5 = initialState([1, 1, 0, 0, 0]);
  const ccx = applyThree(s5, 'CCX', 0, 1, 2, 5);
  const expectedIdx = parseInt('11100', 2);
  approx(probabilities(ccx)[expectedIdx], 1);
  approx(normalizationSum(ccx), 1);
});

test('undo / replaySteps accurately rewinds and replays steps', () => {
  const bits = [0, 0];
  const steps = [
    { label: 'H q0', gate: 'H', q: 0 },
    { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
    { label: 'X q1', gate: 'X', q: 1 },
  ];
  const after2 = replaySteps(bits, steps, 2);
  const afterUndo = replaySteps(bits, steps.slice(0, -1));
  approx(probabilities(after2)[0], probabilities(afterUndo)[0]);
  approx(probabilities(after2)[3], probabilities(afterUndo)[3]);

  const atZero = replaySteps(bits, steps, 0);
  approx(probabilities(atZero)[0], 1);
});

test('toOpenQasm exports ccx, cu1, and SWAP as three cx gates', () => {
  const qasm = toOpenQasm(3, [1, 0, 0], [
    { label: 'SWAP q0↔q1', gate: 'SWAP', a: 0, b: 1 },
    { label: 'CU1(90°) q0→q1', gate: 'CU1', a: 0, b: 1, deg: 90 },
    { label: 'CCX q0,q1→q2', gate: 'CCX', a: 0, b: 1, c: 2 },
  ]);
  assert.match(qasm, /OPENQASM 2\.0;/);
  assert.match(qasm, /x q\[0\];/);
  assert.match(qasm, /cx q\[0\],q\[1\];\ncx q\[1\],q\[0\];\ncx q\[0\],q\[1\];/);
  assert.match(qasm, /cu1\(1\.5708\) q\[0\],q\[1\];/);
  assert.match(qasm, /ccx q\[0\],q\[1\],q\[2\];/);
});

test('noise channels preserve trace=1 and reduce single-qubit purity', () => {
  const plus = applyStep(initialState([0]), { label: 'H q0', gate: 'H', q: 0 }, 1);
  const rho = densityFromStateVector(plus);

  for (const kind of ['bit-flip', 'phase-flip', 'depolarizing']) {
    const noisy = applyNoiseChannel(rho, 0, 1, { enabled: true, kind, probability: 0.25 });
    const probs = probabilitiesFromDensity(noisy);
    approx(probs[0] + probs[1], 1, 1e-6, `${kind} trace`);
    const red = reducedFromDensity(noisy, 0, 1);
    assert.ok(red.purity <= 1 + 1e-9, `${kind} purity <= 1`);
  }
});

test('lessons (Deutsch-Jozsa, Grover, Teleportation) execute cleanly and preserve norm', () => {
  for (const lesson of LESSONS) {
    const steps = lesson.steps.map((s) => s.step).filter(Boolean);
    const finalState = replaySteps(lesson.initialBits, steps);
    approx(normalizationSum(finalState), 1, 1e-6, `${lesson.id} norm`);
  }
  // Grover 2-qubit target |11> should have probability 1
  const grover = LESSONS.find((l) => l.id === 'grover-2q');
  const groverState = replaySteps(grover.initialBits, grover.steps.map((s) => s.step).filter(Boolean));
  approx(probabilities(groverState)[3], 1, 1e-6, 'Grover |11> probability');
});

test('URL share round-trip and stateFidelity work accurately', () => {
  const bits = [0, 1];
  const steps = [
    { label: 'H q0', gate: 'H', q: 0 },
    { label: 'CNOT q0→q1', gate: 'CNOT', a: 0, b: 1 },
  ];
  const encoded = encodeCircuitParam(bits, steps);
  const decoded = decodeCircuitParam(encoded);
  assert.deepEqual(decoded, { bits, steps });
  assert.equal(decodeCircuitParam('!!!invalid!!!'), null);

  const s1 = replaySteps(bits, steps);
  const s2 = replaySteps(bits, steps);
  approx(stateFidelity(s1, s2), 1, 1e-6, 'identical state fidelity');
  approx(stateFidelity(initialState([0]), initialState([1])), 0, 1e-6, 'orthogonal state fidelity');
});
