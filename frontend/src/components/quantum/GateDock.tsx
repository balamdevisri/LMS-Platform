import React from 'react';
import { Sliders } from 'lucide-react';
import { GATES } from '@/quantum/gates';

const AXIS_BADGE: Record<string, { label: string; color: string }> = {
  H: { label: 'X+Z', color: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/30' },
  X: { label: 'X', color: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' },
  Y: { label: 'Y', color: 'bg-sky-500/20 text-sky-200 border-sky-400/30' },
  Z: { label: 'Z', color: 'bg-violet-500/20 text-violet-200 border-violet-400/30' },
  S: { label: 'Z/2', color: 'bg-violet-500/20 text-violet-200 border-violet-400/30' },
  T: { label: 'Z/4', color: 'bg-violet-500/20 text-violet-200 border-violet-400/30' },
};

interface GateDockProps {
  n: number;
  disabled: boolean;
  selected: number;
  onSelectQubit: (q: number) => void;
  control: number;
  control2: number;
  target: number;
  onChangeControl: (q: number) => void;
  onChangeControl2: (q: number) => void;
  onChangeTarget: (q: number) => void;
  angle: number;
  onChangeAngle: (deg: number) => void;
  onApplyGate: (g: string) => void;
  onApplyRot: (axis: string) => void;
  onApplyTwo: (kind: string) => void;
  onApplyThree: (kind: string) => void;
}

export const GateDock: React.FC<GateDockProps> = ({
  n,
  disabled,
  selected,
  onSelectQubit,
  control,
  control2,
  target,
  onChangeControl,
  onChangeControl2,
  onChangeTarget,
  angle,
  onChangeAngle,
  onApplyGate,
  onApplyRot,
  onApplyTwo,
  onApplyThree,
}) => {
  return (
    <aside
      aria-label="Quantum Gate Dock"
      className="ql-panel rounded-2xl border p-4 space-y-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-xs font-bold uppercase tracking-[0.08em] flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
          <Sliders className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" />
          <span>Gate Dock</span>
        </h2>
        <select
          aria-label="Target qubit"
          value={selected}
          onChange={(e) => onSelectQubit(+e.target.value)}
          className="ql-focus px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono font-semibold"
        >
          {Array.from({ length: n }, (_, i) => (
            <option key={i} value={i}>
              Target q{i}
            </option>
          ))}
        </select>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
        Click a gate, drag onto any Bloch sphere, or press <kbd className="font-mono px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[10px]">H X Y Z S T</kbd>.
      </p>

      {/* Single-Qubit Gates */}
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(GATES).map(([key, def]) => {
          const axisInfo = AXIS_BADGE[key];
          return (
            <button
              key={key}
              type="button"
              disabled={disabled}
              draggable={!disabled}
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', key);
                e.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => onApplyGate(key)}
              title={`${def.name}: ${def.desc} (Shortcut: ${key})`}
              className="ql-focus group relative p-2 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 dark:from-cyan-600 dark:to-indigo-600 hover:from-indigo-500 hover:to-violet-500 dark:hover:from-cyan-500 dark:hover:to-indigo-500 text-white shadow-sm cursor-grab active:cursor-grabbing flex flex-col items-center transition-transform active:scale-97 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span className="font-heading font-bold text-sm tracking-wide">{key}</span>
              <span className="text-[9px] font-medium opacity-85 truncate max-w-full">
                {def.name.split(' ')[0]}
              </span>
              {axisInfo && (
                <span
                  className={`mt-1 px-1.5 py-0 rounded border font-mono text-[8px] leading-tight ${axisInfo.color}`}
                >
                  ↻ {axisInfo.label}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Parametric Rotations */}
      <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold font-mono tabular-nums">θ = {angle}°</span>
          <div className="flex gap-1">
            {[45, 90, 180, 270].map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => onChangeAngle(a)}
                className={`ql-focus px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold cursor-pointer ${
                  angle === a
                    ? 'bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {a}°
              </button>
            ))}
          </div>
        </div>
        <input
          aria-label="Rotation angle in degrees"
          type="range"
          min={0}
          max={360}
          step={15}
          value={angle}
          onChange={(e) => onChangeAngle(+e.target.value)}
          className="ql-focus w-full accent-indigo-600 dark:accent-cyan-400"
        />
        <div className="grid grid-cols-3 gap-1.5">
          {(['Rx', 'Ry', 'Rz'] as const).map((g) => (
            <button
              key={g}
              type="button"
              disabled={disabled}
              onClick={() => onApplyRot(g)}
              title={`Rotate ${angle}° around the ${g[1]} axis`}
              className="ql-focus py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 hover:border-indigo-400 dark:hover:border-cyan-400 text-[11px] font-mono font-bold cursor-pointer disabled:opacity-40"
            >
              {g}({angle}°)
            </button>
          ))}
        </div>
      </div>

      {/* Multi-Qubit Gates */}
      {n >= 2 && (
        <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2.5">
          <div className="flex items-center justify-between gap-1 text-[11px]">
            <span className="font-semibold">2-Qubit</span>
            <div className="flex items-center gap-1">
              <select
                aria-label="Control qubit"
                value={control}
                onChange={(e) => onChangeControl(+e.target.value)}
                className="ql-focus px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono font-semibold"
              >
                {Array.from({ length: n }, (_, i) => (
                  <option key={i} value={i}>
                    C:q{i}
                  </option>
                ))}
              </select>
              <span className="text-slate-400">→</span>
              <select
                aria-label="Target qubit for 2-qubit gate"
                value={target}
                onChange={(e) => onChangeTarget(+e.target.value)}
                className="ql-focus px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono font-semibold"
              >
                {Array.from({ length: n }, (_, i) => (
                  <option key={i} value={i}>
                    T:q{i}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'CNOT', label: 'CNOT', tip: 'Flips target qubit when control is |1⟩ (entangler).' },
              { id: 'CZ', label: 'CZ', tip: 'Applies a Z phase flip when both qubits are |1⟩.' },
              { id: 'CU1', label: `CU1(${angle}°)`, tip: `Controlled phase rotation of ${angle}° on |11⟩.` },
              { id: 'SWAP', label: 'SWAP', tip: 'Exchanges the quantum states of two qubits.' },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                disabled={disabled}
                onClick={() => onApplyTwo(g.id)}
                title={g.tip}
                className="ql-focus py-1.5 px-2 rounded-lg border border-amber-300/70 dark:border-violet-500/40 bg-amber-50 dark:bg-violet-950/40 hover:border-amber-500 dark:hover:border-violet-400 text-amber-800 dark:text-violet-200 text-[11px] font-heading font-bold cursor-pointer disabled:opacity-40"
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 3-Qubit Toffoli (CCX) */}
      {n >= 3 && (
        <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between gap-1 text-[11px]">
            <span className="font-semibold">3-Qubit</span>
            <div className="flex items-center gap-1">
              <select
                aria-label="First control qubit"
                value={control}
                onChange={(e) => onChangeControl(+e.target.value)}
                className="ql-focus px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-mono font-semibold"
              >
                {Array.from({ length: n }, (_, i) => (
                  <option key={i} value={i}>
                    C1:q{i}
                  </option>
                ))}
              </select>
              <select
                aria-label="Second control qubit"
                value={control2}
                onChange={(e) => onChangeControl2(+e.target.value)}
                className="ql-focus px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-mono font-semibold"
              >
                {Array.from({ length: n }, (_, i) => (
                  <option key={i} value={i}>
                    C2:q{i}
                  </option>
                ))}
              </select>
              <select
                aria-label="Target qubit for Toffoli"
                value={target}
                onChange={(e) => onChangeTarget(+e.target.value)}
                className="ql-focus px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-mono font-semibold"
              >
                {Array.from({ length: n }, (_, i) => (
                  <option key={i} value={i}>
                    T:q{i}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onApplyThree('CCX')}
            title="Toffoli (CCX): Flips target qubit when both control qubits are |1⟩."
            className="ql-focus w-full py-1.5 px-2 rounded-lg border border-emerald-300/70 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 hover:border-emerald-500 text-emerald-800 dark:text-emerald-200 text-[11px] font-heading font-bold cursor-pointer disabled:opacity-40"
          >
            CCX (Toffoli)
          </button>
        </div>
      )}
    </aside>
  );
};
