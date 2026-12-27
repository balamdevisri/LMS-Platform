import test from 'node:test';
import assert from 'node:assert/strict';

import { validateAndBuildNetlist } from '../src/electronics/netlist.ts';
import { solveDC, simulateRCTransient, simulateACResponse } from '../src/electronics/mnaSolver.ts';

const approx = (a, b, tol = 1e-3, msg = '') => {
  assert.ok(Math.abs(a - b) <= tol, `${msg}: expected ${b}, got ${a}`);
};

test('Ohm law: 10V across 1kΩ yields 10mA and 100mW', () => {
  const comps = [
    { id: 'v1', type: 'V_DC', label: 'V1', x: 0, y: 0, rotation: 0, value: 10, unit: 'V' },
    { id: 'r1', type: 'R', label: 'R1', x: 100, y: 0, rotation: 0, value: 1000, unit: 'Ω' },
    { id: 'g', type: 'GND', label: 'GND', x: 0, y: 100, rotation: 0, value: 0, unit: 'V' },
  ];
  const wires = [
    { id: 'w1', from: { componentId: 'v1', pinId: 'pos' }, to: { componentId: 'r1', pinId: '1' } },
    { id: 'w2', from: { componentId: 'r1', pinId: '2' }, to: { componentId: 'g', pinId: 'gnd' } },
    { id: 'w3', from: { componentId: 'v1', pinId: 'neg' }, to: { componentId: 'g', pinId: 'gnd' } },
  ];
  const { netlist, issues } = validateAndBuildNetlist(comps, wires);
  assert.equal(issues.filter((i) => i.severity === 'error').length, 0);
  const sol = solveDC(netlist);
  assert.equal(sol.ok, true);
  const rBranch = sol.branches.find((b) => b.label === 'R1');
  approx(rBranch.voltageDrop, 10, 1e-4, 'V across R1');
  approx(rBranch.current, 0.01, 1e-5, 'I through R1');
  approx(rBranch.power, 0.1, 1e-5, 'P in R1');
});

test('Voltage divider (10V, 1kΩ / 1kΩ) produces exact 5V midpoint (KVL/KCL)', () => {
  const comps = [
    { id: 'v1', type: 'V_DC', label: 'V1', x: 0, y: 0, rotation: 0, value: 10, unit: 'V' },
    { id: 'r1', type: 'R', label: 'R1', x: 100, y: 0, rotation: 0, value: 1000, unit: 'Ω' },
    { id: 'r2', type: 'R', label: 'R2', x: 200, y: 0, rotation: 0, value: 1000, unit: 'Ω' },
    { id: 'g', type: 'GND', label: 'GND', x: 0, y: 100, rotation: 0, value: 0, unit: 'V' },
  ];
  const wires = [
    { id: 'w1', from: { componentId: 'v1', pinId: 'pos' }, to: { componentId: 'r1', pinId: '1' } },
    { id: 'w2', from: { componentId: 'r1', pinId: '2' }, to: { componentId: 'r2', pinId: '1' } },
    { id: 'w3', from: { componentId: 'r2', pinId: '2' }, to: { componentId: 'g', pinId: 'gnd' } },
    { id: 'w4', from: { componentId: 'v1', pinId: 'neg' }, to: { componentId: 'g', pinId: 'gnd' } },
  ];
  const { netlist } = validateAndBuildNetlist(comps, wires);
  const sol = solveDC(netlist);
  assert.equal(sol.ok, true);
  const r2 = sol.branches.find((b) => b.label === 'R2');
  approx(r2.voltageDrop, 5, 1e-4, 'Midpoint voltage');
  approx(r2.current, 0.005, 1e-5, 'Divider current');
});

test('Missing ground is caught cleanly without returning fake voltages', () => {
  const comps = [
    { id: 'v1', type: 'V_DC', label: 'V1', x: 0, y: 0, rotation: 0, value: 5, unit: 'V' },
    { id: 'r1', type: 'R', label: 'R1', x: 100, y: 0, rotation: 0, value: 1000, unit: 'Ω' },
  ];
  const { netlist, issues } = validateAndBuildNetlist(comps, []);
  assert.ok(issues.some((i) => i.code === 'MISSING_GROUND'));
  const sol = solveDC(netlist);
  assert.equal(sol.ok, false);
});

test('RC transient reaches ~63.2% Vin at t = tau', () => {
  const { points, tauMs } = simulateRCTransient(10, 1000, 10, 50, 200);
  approx(tauMs, 10, 1e-6, 'tau = RC = 10ms');
  const atTau = points.reduce((best, p) =>
    Math.abs(p.tMs - tauMs) < Math.abs(best.tMs - tauMs) ? p : best
  );
  approx(atTau.vCap, 10 * (1 - Math.exp(-1)), 0.15, 'V_C(tau) ~ 6.32V');
});

test('AC low-pass filter hits -3dB at fc = 1/(2*pi*R*C)', () => {
  const { cutoffHz } = simulateACResponse(1000, 1, 0, 10, 10000, 50);
  approx(cutoffHz, 159.155, 0.1, 'fc');
  const atFc = simulateACResponse(1000, 1, 0, cutoffHz, cutoffHz * 1.001, 2).points[0];
  approx(atFc.gainDb, -3.01, 0.05, '-3dB at cutoff');
});
