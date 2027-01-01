import { add, bitAt, c, conj, mul, scale } from './complex.ts';
import { applyStep, initialState } from './engine.ts';
import { GATES } from './gates.ts';
import type { C, NoiseConfig, ReducedQubitState, Step } from './types.ts';

export type DensityMatrix = C[][];

export function densityFromStateVector(state: C[]): DensityMatrix {
  return state.map((rowAmp) => state.map((colAmp) => mul(rowAmp, conj(colAmp))));
}

export function probabilitiesFromDensity(rho: DensityMatrix): number[] {
  return rho.map((row, i) => Math.max(0, row[i].re));
}

function applySingleQubitOperatorToDensity(
  rho: DensityMatrix,
  op: C[][],
  q: number,
  n: number
): DensityMatrix {
  const dim = rho.length;
  const stride = 1 << (n - 1 - q);
  const temp: DensityMatrix = Array.from({ length: dim }, () =>
    Array.from({ length: dim }, () => c(0, 0))
  );

  // Left multiply: op * rho
  for (let i = 0; i < dim; i++) {
    if (bitAt(i, q, n) === 0) {
      const i1 = i | stride;
      for (let col = 0; col < dim; col++) {
        temp[i][col] = add(mul(op[0][0], rho[i][col]), mul(op[0][1], rho[i1][col]));
        temp[i1][col] = add(mul(op[1][0], rho[i][col]), mul(op[1][1], rho[i1][col]));
      }
    }
  }

  // Right multiply: temp * op^dagger
  const out: DensityMatrix = Array.from({ length: dim }, () =>
    Array.from({ length: dim }, () => c(0, 0))
  );
  const opDag = [
    [conj(op[0][0]), conj(op[1][0])],
    [conj(op[0][1]), conj(op[1][1])],
  ];
  for (let row = 0; row < dim; row++) {
    for (let j = 0; j < dim; j++) {
      if (bitAt(j, q, n) === 0) {
        const j1 = j | stride;
        out[row][j] = add(mul(temp[row][j], opDag[0][0]), mul(temp[row][j1], opDag[1][0]));
        out[row][j1] = add(mul(temp[row][j], opDag[0][1]), mul(temp[row][j1], opDag[1][1]));
      }
    }
  }
  return out;
}

export function applyNoiseChannel(
  rho: DensityMatrix,
  q: number,
  n: number,
  noise: NoiseConfig
): DensityMatrix {
  if (!noise.enabled || noise.probability <= 0) return rho;
  const p = Math.max(0, Math.min(1, noise.probability));
  const dim = rho.length;

  const mix = (terms: Array<{ weight: number; mat: DensityMatrix }>): DensityMatrix => {
    const out: DensityMatrix = Array.from({ length: dim }, () =>
      Array.from({ length: dim }, () => c(0, 0))
    );
    for (const term of terms) {
      for (let r = 0; r < dim; r++) {
        for (let col = 0; col < dim; col++) {
          out[r][col] = add(out[r][col], scale(term.mat[r][col], term.weight));
        }
      }
    }
    return out;
  };

  if (noise.kind === 'bit-flip') {
    const xRho = applySingleQubitOperatorToDensity(rho, GATES.X.m, q, n);
    return mix([
      { weight: 1 - p, mat: rho },
      { weight: p, mat: xRho },
    ]);
  }
  if (noise.kind === 'phase-flip') {
    const zRho = applySingleQubitOperatorToDensity(rho, GATES.Z.m, q, n);
    return mix([
      { weight: 1 - p, mat: rho },
      { weight: p, mat: zRho },
    ]);
  }
  // Depolarizing channel: (1-p)ρ + (p/3)(XρX + YρY + ZρZ)
  const xRho = applySingleQubitOperatorToDensity(rho, GATES.X.m, q, n);
  const yRho = applySingleQubitOperatorToDensity(rho, GATES.Y.m, q, n);
  const zRho = applySingleQubitOperatorToDensity(rho, GATES.Z.m, q, n);
  return mix([
    { weight: 1 - p, mat: rho },
    { weight: p / 3, mat: xRho },
    { weight: p / 3, mat: yRho },
    { weight: p / 3, mat: zRho },
  ]);
}

const dagger = (m: DensityMatrix): DensityMatrix =>
  m.map((_, r) => m.map((row) => conj(row[r])));

/** U·M for a circuit step, applied to every column of M. */
function applyStepToColumns(m: DensityMatrix, step: Step, n: number): DensityMatrix {
  const columns = m.map((_, col) => applyStep(m.map((row) => row[col]), step, n));
  return m.map((_, r) => columns.map((column) => column[r]));
}

/**
 * Density matrix of the circuit with the noise channel applied after every
 * gate, on the qubits that gate touched. Longer circuits therefore lose more.
 */
export function noisyDensity(bits: number[], steps: Step[], noise: NoiseConfig): DensityMatrix {
  const n = bits.length;
  let rho = densityFromStateVector(initialState(bits));
  for (const step of steps) {
    // (UρU†) = U·(Uρ)† because ρ is Hermitian
    rho = applyStepToColumns(dagger(applyStepToColumns(rho, step, n)), step, n);
    for (const q of [step.q, step.a, step.b, step.c]) {
      if (q !== undefined) rho = applyNoiseChannel(rho, q, n, noise);
    }
  }
  return rho;
}

export function reducedFromDensity(rho: DensityMatrix, q: number, n: number): ReducedQubitState {
  let r00 = 0;
  let r11 = 0;
  let r01 = c(0, 0);
  const stride = 1 << (n - 1 - q);
  for (let i = 0; i < rho.length; i++) {
    if (bitAt(i, q, n) === 0) {
      r00 += rho[i][i].re;
      r01 = add(r01, rho[i][i | stride]);
    } else {
      r11 += rho[i][i].re;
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
