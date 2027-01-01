export type GateFamily = 'superpose' | 'pauli' | 'phase' | 'rotate' | 'multi';

export function gateFamily(gate: string): GateFamily {
  if (gate === 'H') return 'superpose';
  if (['X', 'Y', 'Z'].includes(gate)) return 'pauli';
  if (['S', 'T', 'Sdg', 'Tdg'].includes(gate)) return 'phase';
  if (['Rx', 'Ry', 'Rz'].includes(gate)) return 'rotate';
  return 'multi';
}

/** One colour per kind of gate, the same in the palette and in the circuit. White text passes AA. */
export const GATE_COLORS: Record<GateFamily, string> = {
  superpose: '#4f46e5',
  pauli: '#be123c',
  phase: '#0e7490',
  rotate: '#7e22ce',
  multi: '#b45309',
};

export const gateColor = (gate: string) => GATE_COLORS[gateFamily(gate)];
