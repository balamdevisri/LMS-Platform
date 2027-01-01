import React from 'react';
import { GATES, gateSymbol } from '@/quantum/gates';
import { gateColor } from './gateStyles';

interface GatePaletteProps {
  n: number;
  selected: number;
  onSelect: (q: number) => void;
  /** Controls first, target last. */
  wires: [number, number, number];
  onWires: (wires: [number, number, number]) => void;
  angle: number;
  onAngle: (deg: number) => void;
  onGate: (gate: string) => void;
}

const MULTI = [
  { gate: 'CNOT', label: 'CNOT', hint: 'Flips the target when the control is 1' },
  { gate: 'CZ', label: 'CZ', hint: 'Changes the sign when both qubits are 1' },
  { gate: 'CU1', label: 'C-Phase', hint: 'Turns the phase by θ when both qubits are 1' },
  { gate: 'SWAP', label: 'SWAP', hint: 'Exchanges the two qubits' },
];

const selectClass =
  'ql-focus h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-[13px] font-semibold';

export const GatePalette: React.FC<GatePaletteProps> = ({
  n,
  selected,
  onSelect,
  wires,
  onWires,
  angle,
  onAngle,
  onGate,
}) => {
  const qubits = Array.from({ length: n }, (_, i) => i);

  const gateButton = (gate: string, text: string, hint: string, disabled = false) => (
    <button
      key={gate}
      type="button"
      draggable={!disabled}
      disabled={disabled}
      title={hint}
      aria-label={`${text}: ${hint}`}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', gate);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => onGate(gate)}
      style={{ background: gateColor(gate) }}
      className="ql-focus h-11 rounded-lg px-1 text-sm font-bold text-white cursor-grab active:cursor-grabbing transition-transform hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:translate-y-0"
    >
      {text}
    </button>
  );

  const wireSelect = (slot: 0 | 1 | 2, label: string) => (
    <label className="min-w-0 flex-1 space-y-1 text-xs text-slate-600 dark:text-slate-400">
      <span>{label}</span>
      <select
        value={wires[slot]}
        onChange={(e) => {
          const next = [...wires] as [number, number, number];
          const picked = Number(e.target.value);
          // Picking a qubit that is already in use swaps the two roles.
          const clash = next.findIndex((q, i) => i !== slot && q === picked);
          if (clash >= 0) next[clash] = next[slot];
          next[slot] = picked;
          onWires(next);
        }}
        className={selectClass}
      >
        {qubits.map((q) => (
          <option key={q} value={q}>
            q{q}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold">One-qubit gates</h2>
          <div role="group" aria-label="Apply gates to" className="flex gap-1">
            {qubits.map((q) => (
              <button
                key={q}
                type="button"
                aria-pressed={selected === q}
                onClick={() => onSelect(q)}
                className={`ql-focus h-7 min-w-7 px-1 rounded-md text-xs font-bold cursor-pointer ${
                  selected === q
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                q{q}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {['H', 'X', 'Y', 'Z', 'S', 'T', 'Sdg', 'Tdg'].map((g) =>
            gateButton(g, gateSymbol(g), `${GATES[g].name}. ${GATES[g].desc}`)
          )}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Rotations</h2>
          <span className="font-mono text-[13px] tabular-nums">θ = {angle}°</span>
        </div>
        <input
          aria-label="Rotation angle"
          type="range"
          min={-180}
          max={180}
          step={5}
          value={angle}
          onChange={(e) => onAngle(Number(e.target.value))}
          className="ql-focus w-full accent-purple-700 dark:accent-purple-400"
        />
        <div className="grid grid-cols-3 gap-1.5">
          {['Rx', 'Ry', 'Rz'].map((g) =>
            gateButton(g, g, `Rotate by ${angle}° around the ${g[1].toUpperCase()} axis`)
          )}
        </div>
      </div>

      <div className="space-y-2.5">
        <h2 className="text-sm font-bold">Two and three-qubit gates</h2>
        {n < 2 ? (
          <p className="text-[13px] text-slate-600 dark:text-slate-400">Add a qubit to use these gates.</p>
        ) : (
          <>
            <div className="flex gap-2">
              {wireSelect(0, 'Control')}
              {n > 2 && wireSelect(1, 'Control 2')}
              {wireSelect(2, 'Target')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {MULTI.map((m) => gateButton(m.gate, m.label, m.hint))}
            </div>
            {n > 2 && (
              <div className="grid">
                {gateButton('CCX', 'Toffoli (CCX)', 'Flips the target when both controls are 1')}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
