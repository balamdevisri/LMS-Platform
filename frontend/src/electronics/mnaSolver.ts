import type { Netlist } from './types.ts';

export type DCBranchResult = {
  id: string;
  label: string;
  type: string;
  voltageDrop: number;
  current: number;
  power: number;
};

export type DCSolution = {
  ok: boolean;
  error?: string;
  nodeVoltages: Record<string, number>;
  branches: DCBranchResult[];
};

export type TransientPoint = {
  tMs: number;
  vSource: number;
  vCap: number;
  currentMa: number;
};

export type ACPoint = {
  freqHz: number;
  gainDb: number;
  phaseDeg: number;
};

/**
 * Gaussian elimination with partial pivoting.
 * Returns null if the matrix is singular or ill-conditioned.
 */
export function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  if (n === 0) return [];
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-12) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = M[r][n];
    for (let c = r + 1; c < n; c++) {
      sum -= M[r][c] * x[c];
    }
    x[r] = sum / M[r][r];
    if (!Number.isFinite(x[r])) return null;
  }
  return x;
}

/**
 * Exact DC Operating Point using Modified Nodal Analysis (MNA).
 * Supports R, V_DC, I_DC, C (open at DC), and L (small 1e-4Ω series at DC).
 */
export function solveDC(netlist: Netlist): DCSolution {
  if (!netlist.hasGround) {
    return {
      ok: false,
      error: 'Missing ground reference node (GND). Cannot solve nodal voltages.',
      nodeVoltages: {},
      branches: [],
    };
  }

  const nonGndNodes = netlist.nodes.filter((n) => n !== '0');
  const nodeIndex = new Map<string, number>();
  nonGndNodes.forEach((n, idx) => nodeIndex.set(n, idx));

  const vSources = netlist.elements.filter((e) => e.type === 'V_DC');
  const numNodes = nonGndNodes.length;
  const dim = numNodes + vSources.length;

  if (dim === 0) {
    return { ok: true, nodeVoltages: { '0': 0 }, branches: [] };
  }

  const A = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
  const z = new Array<number>(dim).fill(0);

  const stampConductance = (n1: string, n2: string, g: number) => {
    const i1 = nodeIndex.get(n1);
    const i2 = nodeIndex.get(n2);
    if (i1 !== undefined) A[i1][i1] += g;
    if (i2 !== undefined) A[i2][i2] += g;
    if (i1 !== undefined && i2 !== undefined) {
      A[i1][i2] -= g;
      A[i2][i1] -= g;
    }
  };

  for (const el of netlist.elements) {
    if (el.nodes.length < 2) continue;
    if (el.type === 'R' && el.value > 0) {
      stampConductance(el.nodes[0], el.nodes[1], 1 / el.value);
    } else if (el.type === 'L') {
      stampConductance(el.nodes[0], el.nodes[1], 1e4); // near-short at DC
    } else if (el.type === 'I_DC') {
      const iPos = nodeIndex.get(el.nodes[0]);
      const iNeg = nodeIndex.get(el.nodes[1]);
      if (iPos !== undefined) z[iPos] += el.value;
      if (iNeg !== undefined) z[iNeg] -= el.value;
    }
  }

  vSources.forEach((vs, k) => {
    const row = numNodes + k;
    const iPos = nodeIndex.get(vs.nodes[0]);
    const iNeg = nodeIndex.get(vs.nodes[1]);
    if (iPos !== undefined) {
      A[iPos][row] += 1;
      A[row][iPos] += 1;
    }
    if (iNeg !== undefined) {
      A[iNeg][row] -= 1;
      A[row][iNeg] -= 1;
    }
    z[row] = vs.value;
  });

  const x = solveLinearSystem(A, z);
  if (!x) {
    return {
      ok: false,
      error: 'Singular circuit matrix (check for floating nodes, open loops, or shorted voltage sources).',
      nodeVoltages: {},
      branches: [],
    };
  }

  const nodeVoltages: Record<string, number> = { '0': 0 };
  nonGndNodes.forEach((n, idx) => {
    nodeVoltages[n] = x[idx];
  });

  const branches: DCBranchResult[] = [];
  for (const el of netlist.elements) {
    if (el.nodes.length < 2) continue;
    const v1 = nodeVoltages[el.nodes[0]] ?? 0;
    const v2 = nodeVoltages[el.nodes[1]] ?? 0;
    const vDrop = v1 - v2;
    if (el.type === 'R' && el.value > 0) {
      const current = vDrop / el.value;
      branches.push({
        id: el.id,
        label: el.label,
        type: el.type,
        voltageDrop: vDrop,
        current,
        power: vDrop * current,
      });
    } else if (el.type === 'V_DC') {
      const k = vSources.findIndex((s) => s.id === el.id);
      const current = x[numNodes + k] ?? 0;
      branches.push({
        id: el.id,
        label: el.label,
        type: el.type,
        voltageDrop: vDrop,
        current,
        power: -vDrop * current,
      });
    }
  }

  return { ok: true, nodeVoltages, branches };
}

/**
 * Backward-Euler RC step response transient simulation.
 */
export function simulateRCTransient(
  vin: number,
  rOhms: number,
  cMicroF: number,
  durationMs: number,
  steps = 100
): { points: TransientPoint[]; tauMs: number } {
  const C = Math.max(1e-12, cMicroF * 1e-6);
  const R = Math.max(1e-3, rOhms);
  const tauMs = R * C * 1000;
  const dt = (durationMs / 1000) / Math.max(10, steps);
  const points: TransientPoint[] = [];
  let vCap = 0;

  for (let i = 0; i <= steps; i++) {
    const tMs = (i / steps) * durationMs;
    const current = (vin - vCap) / R;
    points.push({ tMs, vSource: vin, vCap, currentMa: current * 1000 });
    // Backward Euler update: (vCap_next - vCap) / dt = (vin - vCap_next) / (R*C)
    vCap = (vCap + (dt / (R * C)) * vin) / (1 + dt / (R * C));
  }

  return { points, tauMs };
}

/**
 * Exact AC frequency response for series RC low-pass filter (or RLC if L > 0).
 */
export function simulateACResponse(
  rOhms: number,
  cMicroF: number,
  lMilliH = 0,
  startHz = 1,
  stopHz = 100000,
  count = 80
): { points: ACPoint[]; cutoffHz: number } {
  const R = Math.max(1e-3, rOhms);
  const C = Math.max(1e-12, cMicroF * 1e-6);
  const L = Math.max(0, lMilliH * 1e-3);
  const cutoffHz = 1 / (2 * Math.PI * R * C);

  const logMin = Math.log10(Math.max(0.1, startHz));
  const logMax = Math.log10(Math.max(startHz * 10, stopHz));
  const points: ACPoint[] = [];

  for (let i = 0; i < count; i++) {
    const f = Math.pow(10, logMin + (i / (count - 1)) * (logMax - logMin));
    const w = 2 * Math.PI * f;
    // Output across capacitor: H(jw) = (1/jwC) / (R + j(wL - 1/wC))
    const reDen = 1 - w * w * L * C;
    const imDen = w * R * C;
    const magH = 1 / Math.hypot(reDen, imDen);
    const gainDb = 20 * Math.log10(Math.max(1e-9, magH));
    const phaseDeg = (-Math.atan2(imDen, reDen) * 180) / Math.PI;
    points.push({ freqHz: f, gainDb, phaseDeg });
  }

  return { points, cutoffHz };
}
