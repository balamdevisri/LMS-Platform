import type { ComponentCategory, ComponentSpec } from './types.ts';

export const CATEGORY_LABELS: Record<ComponentCategory, string> = {
  passive: 'Passive',
  active: 'Active',
  sources: 'Sources & GND',
  digital: 'Digital Logic',
  instruments: 'Instruments',
  microcontrollers: 'Microcontrollers',
};

const TWO_PIN = [
  { id: '1', label: 'A', dx: -40, dy: 0 },
  { id: '2', label: 'B', dx: 40, dy: 0 },
];

export const COMPONENT_LIBRARY: ComponentSpec[] = [
  // Passive
  { type: 'R', name: 'Resistor', prefix: 'R', category: 'passive', defaultValue: 1000, unit: 'Ω', description: 'Limits current according to Ohm’s Law (V = IR).', pins: TWO_PIN, simSupported: true },
  { type: 'C', name: 'Capacitor', prefix: 'C', category: 'passive', defaultValue: 10, unit: 'µF', description: 'Stores energy in an electric field (I = C·dV/dt).', pins: TWO_PIN, simSupported: true },
  { type: 'L', name: 'Inductor', prefix: 'L', category: 'passive', defaultValue: 10, unit: 'mH', description: 'Stores energy in a magnetic field (V = L·dI/dt).', pins: TWO_PIN, simSupported: true },
  { type: 'POT', name: 'Potentiometer', prefix: 'RV', category: 'passive', defaultValue: 10000, unit: 'Ω', description: 'Three-terminal variable resistive divider.', pins: [{ id: '1', label: 'A', dx: -40, dy: 0 }, { id: '2', label: 'W', dx: 0, dy: -30 }, { id: '3', label: 'B', dx: 40, dy: 0 }], simSupported: false },

  // Sources
  { type: 'V_DC', name: 'DC Voltage Source', prefix: 'V', category: 'sources', defaultValue: 5, unit: 'V', description: 'Independent constant voltage source.', pins: [{ id: 'pos', label: '+', dx: 0, dy: -35 }, { id: 'neg', label: '−', dx: 0, dy: 35 }], simSupported: true },
  { type: 'V_AC', name: 'AC Voltage Source', prefix: 'VAC', category: 'sources', defaultValue: 5, unit: 'Vpk', description: 'Sinusoidal voltage source for AC & transient analysis.', pins: [{ id: 'pos', label: '+', dx: 0, dy: -35 }, { id: 'neg', label: '−', dx: 0, dy: 35 }], simSupported: true },
  { type: 'I_DC', name: 'DC Current Source', prefix: 'I', category: 'sources', defaultValue: 0.01, unit: 'A', description: 'Independent constant current source.', pins: [{ id: 'out', label: '+', dx: 0, dy: -35 }, { id: 'in', label: '−', dx: 0, dy: 35 }], simSupported: true },
  { type: 'GND', name: 'Ground (0V Ref)', prefix: 'GND', category: 'sources', defaultValue: 0, unit: 'V', description: 'Reference node (0 V) required for nodal simulation.', pins: [{ id: 'gnd', label: '0', dx: 0, dy: -20 }], simSupported: true },

  // Active
  { type: 'D', name: 'Diode', prefix: 'D', category: 'active', defaultValue: 0.7, unit: 'Vf', description: 'PN junction diode allowing current primarily in one direction.', pins: TWO_PIN, simSupported: false },
  { type: 'LED', name: 'LED', prefix: 'LED', category: 'active', defaultValue: 2.0, unit: 'Vf', description: 'Light-emitting diode with forward voltage drop.', pins: TWO_PIN, simSupported: false },
  { type: 'BJT_NPN', name: 'NPN BJT Transistor', prefix: 'Q', category: 'active', defaultValue: 100, unit: 'β', description: 'Bipolar junction transistor for amplification or switching.', pins: [{ id: 'B', label: 'B', dx: -40, dy: 0 }, { id: 'C', label: 'C', dx: 20, dy: -30 }, { id: 'E', label: 'E', dx: 20, dy: 30 }], simSupported: false },
  { type: 'OPAMP', name: 'Op-Amp (Ideal)', prefix: 'U', category: 'active', defaultValue: 100000, unit: 'Av', description: 'Differential operational amplifier.', pins: [{ id: 'in_p', label: '+', dx: -40, dy: -15 }, { id: 'in_n', label: '−', dx: -40, dy: 15 }, { id: 'out', label: 'OUT', dx: 40, dy: 0 }], simSupported: false },

  // Digital
  { type: 'AND', name: 'AND Gate', prefix: 'U', category: 'digital', defaultValue: 2, unit: 'in', description: 'Outputs HIGH only when all inputs are HIGH.', pins: [{ id: 'a', label: 'A', dx: -40, dy: -15 }, { id: 'b', label: 'B', dx: -40, dy: 15 }, { id: 'y', label: 'Y', dx: 40, dy: 0 }], simSupported: false },
  { type: 'OR', name: 'OR Gate', prefix: 'U', category: 'digital', defaultValue: 2, unit: 'in', description: 'Outputs HIGH when any input is HIGH.', pins: [{ id: 'a', label: 'A', dx: -40, dy: -15 }, { id: 'b', label: 'B', dx: -40, dy: 15 }, { id: 'y', label: 'Y', dx: 40, dy: 0 }], simSupported: false },
  { type: 'NOT', name: 'NOT Gate', prefix: 'U', category: 'digital', defaultValue: 1, unit: 'in', description: 'Inverts the logical input state.', pins: [{ id: 'a', label: 'A', dx: -40, dy: 0 }, { id: 'y', label: 'Y', dx: 40, dy: 0 }], simSupported: false },
  { type: 'XOR', name: 'XOR Gate', prefix: 'U', category: 'digital', defaultValue: 2, unit: 'in', description: 'Outputs HIGH when inputs differ.', pins: [{ id: 'a', label: 'A', dx: -40, dy: -15 }, { id: 'b', label: 'B', dx: -40, dy: 15 }, { id: 'y', label: 'Y', dx: 40, dy: 0 }], simSupported: false },

  // Instruments
  { type: 'VM', name: 'Voltmeter', prefix: 'VM', category: 'instruments', defaultValue: 0, unit: 'V', description: 'Measures voltage difference between two nodes.', pins: TWO_PIN, simSupported: true },
  { type: 'SCOPE', name: 'Oscilloscope', prefix: 'OSC', category: 'instruments', defaultValue: 1, unit: 'ch', description: 'Plots time-domain voltage waveforms.', pins: [{ id: 'ch1', label: 'CH1', dx: -40, dy: 0 }, { id: 'ref', label: 'REF', dx: 40, dy: 0 }], simSupported: true },

  // Microcontrollers
  { type: 'MCU_UNO', name: 'Arduino Uno', prefix: 'MCU', category: 'microcontrollers', defaultValue: 5, unit: 'V', description: '5V GPIO controller reference block.', pins: [{ id: 'd13', label: 'D13', dx: -40, dy: -15 }, { id: 'a0', label: 'A0', dx: -40, dy: 15 }, { id: 'vcc', label: '5V', dx: 40, dy: -15 }, { id: 'gnd', label: 'GND', dx: 40, dy: 15 }], simSupported: false },
  { type: 'SW', name: 'Push Switch', prefix: 'SW', category: 'microcontrollers', defaultValue: 0, unit: 'state', description: 'Momentary normally-open switch.', pins: TWO_PIN, simSupported: false },
];

export function getComponentSpec(type: string): ComponentSpec | undefined {
  return COMPONENT_LIBRARY.find((c) => c.type === type);
}

export function getPinWorldPosition(
  comp: { x: number; y: number; rotation: 0 | 90 | 180 | 270 },
  dx: number,
  dy: number
): { x: number; y: number } {
  const rad = (comp.rotation * Math.PI) / 180;
  const co = Math.round(Math.cos(rad));
  const si = Math.round(Math.sin(rad));
  return {
    x: comp.x + dx * co - dy * si,
    y: comp.y + dx * si + dy * co,
  };
}
