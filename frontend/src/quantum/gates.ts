import { c, mul } from './complex.ts';
import type { C, GateDef } from './types.ts';

export const SQRT1_2 = Math.SQRT1_2;

export const GATES: Record<string, GateDef> = {
  H: {
    name: 'Hadamard',
    m: [
      [c(SQRT1_2), c(SQRT1_2)],
      [c(SQRT1_2), c(-SQRT1_2)],
    ],
    eq: 'H = (1/√2)[[1,1],[1,−1]]',
    desc: 'Creates an equal superposition (50-50) by rotating 180° around X+Z.',
    axis: [SQRT1_2, 0, SQRT1_2],
  },
  X: {
    name: 'Pauli-X (NOT)',
    m: [
      [c(0), c(1)],
      [c(1), c(0)],
    ],
    eq: 'X = [[0,1],[1,0]]',
    desc: 'Flips the qubit: |0⟩ ↔ |1⟩ (180° rotation around X).',
    axis: [1, 0, 0],
  },
  Y: {
    name: 'Pauli-Y',
    m: [
      [c(0), c(0, -1)],
      [c(0, 1), c(0)],
    ],
    eq: 'Y = [[0,−i],[i,0]]',
    desc: 'Bit flip combined with a phase factor of i (180° rotation around Y).',
    axis: [0, 1, 0],
  },
  Z: {
    name: 'Pauli-Z',
    m: [
      [c(1), c(0)],
      [c(0), c(-1)],
    ],
    eq: 'Z = [[1,0],[0,−1]]',
    desc: 'Phase flip: |1⟩ → −|1⟩ (180° rotation around Z).',
    axis: [0, 0, 1],
  },
  S: {
    name: 'Phase (π/2)',
    m: [
      [c(1), c(0)],
      [c(0), c(0, 1)],
    ],
    eq: 'S = [[1,0],[0,i]]',
    desc: 'Rotates the phase by 90° around Z.',
    axis: [0, 0, 1],
  },
  T: {
    name: 'T-Gate (π/4)',
    m: [
      [c(1), c(0)],
      [c(0), c(SQRT1_2, SQRT1_2)],
    ],
    eq: 'T = [[1,0],[0,e^{iπ/4}]]',
    desc: 'Rotates the phase by 45° around Z.',
    axis: [0, 0, 1],
  },
  Sdg: {
    name: 'S dagger (−π/2)',
    m: [
      [c(1), c(0)],
      [c(0), c(0, -1)],
    ],
    eq: 'S† = [[1,0],[0,−i]]',
    desc: 'Undoes S: rotates the phase by −90° around Z.',
    axis: [0, 0, 1],
  },
  Tdg: {
    name: 'T dagger (−π/4)',
    m: [
      [c(1), c(0)],
      [c(0), c(SQRT1_2, -SQRT1_2)],
    ],
    eq: 'T† = [[1,0],[0,e^{−iπ/4}]]',
    desc: 'Undoes T: rotates the phase by −45° around Z.',
    axis: [0, 0, 1],
  },
};

/** Gate name as students write it on paper. */
export const gateSymbol = (gate: string): string =>
  ({ Sdg: 'S†', Tdg: 'T†', CU1: 'P', CCX: 'CCX' })[gate] ?? gate;

export const rotGate = (axis: string, deg: number): GateDef => {
  const t = (deg * Math.PI) / 180;
  const co = Math.cos(t / 2);
  const si = Math.sin(t / 2);
  if (axis === 'Rx') {
    return {
      name: `Rx(${deg}°)`,
      m: [
        [c(co), c(0, -si)],
        [c(0, -si), c(co)],
      ],
      eq: `Rx(${deg}°) = cos(θ/2)I − i·sin(θ/2)X`,
      desc: `Rotation of ${deg}° about the X axis.`,
      axis: [1, 0, 0],
    };
  }
  if (axis === 'Ry') {
    return {
      name: `Ry(${deg}°)`,
      m: [
        [c(co), c(-si)],
        [c(si), c(co)],
      ],
      eq: `Ry(${deg}°) = [[cos θ/2, −sin θ/2],[sin θ/2, cos θ/2]]`,
      desc: `Rotation of ${deg}° about the Y axis.`,
      axis: [0, 1, 0],
    };
  }
  return {
    name: `Rz(${deg}°)`,
    m: [
      [c(co, -si), c(0)],
      [c(0), c(co, si)],
    ],
    eq: `Rz(${deg}°) = diag(e^{−iθ/2}, e^{iθ/2})`,
    desc: `Phase rotation of ${deg}° about the Z axis.`,
    axis: [0, 0, 1],
  };
};

/**
 * Computes U^t for a 2x2 unitary matrix U and t in [0, 1].
 * Extracts global phase e^{i*gamma} and SU(2) axis-angle (n, alpha),
 * then returns e^{i*gamma*t} * (cos(alpha*t/2)I - i*sin(alpha*t/2)(n·sigma)).
 * Guarantees U^0 = I and U^1 = U.
 */
export function fractionalGateMatrix(gate: string, t: number, deg = 90): C[][] {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped <= 0) {
    return [
      [c(1), c(0)],
      [c(0), c(1)],
    ];
  }
  if (gate === 'Rx' || gate === 'Ry' || gate === 'Rz') {
    return rotGate(gate, deg * clamped).m;
  }

  const def = GATES[gate];
  if (!def) {
    return [
      [c(1), c(0)],
      [c(0), c(1)],
    ];
  }
  if (clamped >= 1) return def.m;

  const u = def.m;
  // det(U) = u00*u11 - u01*u10 = e^{i * 2 * gamma}
  const det = c(
    u[0][0].re * u[1][1].re - u[0][0].im * u[1][1].im - (u[0][1].re * u[1][0].re - u[0][1].im * u[1][0].im),
    u[0][0].re * u[1][1].im + u[0][0].im * u[1][1].re - (u[0][1].re * u[1][0].im + u[0][1].im * u[1][0].re)
  );
  const twoGamma = Math.atan2(det.im, det.re);
  const gamma = twoGamma / 2;
  const invPhase = c(Math.cos(-gamma), Math.sin(-gamma));

  // V = e^{-i*gamma} * U is in SU(2)
  const v00 = mul(u[0][0], invPhase);
  const v01 = mul(u[0][1], invPhase);
  const v10 = mul(u[1][0], invPhase);
  const v11 = mul(u[1][1], invPhase);

  // For SU(2): V = cos(alpha/2) I - i sin(alpha/2) (nx X + ny Y + nz Z)
  const cosHalf = Math.max(-1, Math.min(1, (v00.re + v11.re) / 2));
  const halfAngle = Math.acos(cosHalf);
  const sinHalf = Math.sin(halfAngle);

  if (Math.abs(sinHalf) < 1e-8) {
    const ph = c(Math.cos(gamma * clamped), Math.sin(gamma * clamped));
    return [
      [ph, c(0)],
      [c(0), ph],
    ];
  }

  const nx = -(v01.im + v10.im) / (2 * sinHalf);
  const ny = (v10.re - v01.re) / (2 * sinHalf);
  const nz = -(v00.im - v11.im) / (2 * sinHalf);

  const th = halfAngle * clamped;
  const co = Math.cos(th);
  const si = Math.sin(th);
  const gPhase = c(Math.cos(gamma * clamped), Math.sin(gamma * clamped));

  const s00 = c(co, -si * nz);
  const s01 = c(-si * ny, -si * nx);
  const s10 = c(si * ny, -si * nx);
  const s11 = c(co, si * nz);

  return [
    [mul(gPhase, s00), mul(gPhase, s01)],
    [mul(gPhase, s10), mul(gPhase, s11)],
  ];
}
