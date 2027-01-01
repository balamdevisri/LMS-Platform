import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, Trash2 } from 'lucide-react';
import { MAX_REGISTER, stepQubits } from '@/quantum/circuitModel';
import { gateSymbol } from '@/quantum/gates';
import type { Step } from '@/quantum/types';
import { gateColor } from './gateStyles';

const ROW = 56;
const COL = 62;
const PAD = 22;
const BOX = 42;

interface CircuitEditorProps {
  bits: number[];
  steps: Step[];
  cursor: number;
  selected: number;
  isDark: boolean;
  onSelectQubit: (q: number) => void;
  onToggleBit: (q: number) => void;
  onAddQubit: () => void;
  onRemoveQubit: () => void;
  onScrub: (cursor: number) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, by: -1 | 1) => void;
  onDropGate: (gate: string, qubit: number) => void;
}

export const CircuitEditor: React.FC<CircuitEditorProps> = ({
  bits,
  steps,
  cursor,
  selected,
  isDark,
  onSelectQubit,
  onToggleBit,
  onAddQubit,
  onRemoveQubit,
  onScrub,
  onRemove,
  onMove,
  onDropGate,
}) => {
  const n = bits.length;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dropRow, setDropRow] = useState<number | null>(null);
  const width = PAD * 2 + Math.max(4, steps.length + 1) * COL;
  const height = n * ROW;
  const wireY = (q: number) => q * ROW + ROW / 2;
  const colX = (i: number) => PAD + i * COL + COL / 2;
  const ink = isDark ? '#e2e8f0' : '#0f172a';
  const surface = isDark ? '#0b1124' : '#ffffff';
  const active = cursor > 0 ? steps[cursor - 1] : undefined;

  // Keep the gate that just ran in view.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const x = PAD + cursor * COL;
    if (x > el.scrollLeft + el.clientWidth - COL || x < el.scrollLeft + COL) {
      el.scrollTo({ left: x - el.clientWidth / 2, behavior: 'smooth' });
    }
  }, [cursor, steps.length]);

  const rowAt = (e: React.DragEvent) => {
    const top = e.currentTarget.getBoundingClientRect().top;
    return Math.max(0, Math.min(n - 1, Math.floor((e.clientY - top) / ROW)));
  };

  const drawStep = (s: Step, i: number) => {
    const x = colX(i);
    const color = gateColor(s.gate);
    const isActive = i === cursor - 1;
    const qubits = stepQubits(s);
    const ys = qubits.map(wireY);
    const target = qubits[qubits.length - 1];

    const box = (q: number, text: string) => (
      <g key={`box${q}`}>
        <rect x={x - BOX / 2} y={wireY(q) - BOX / 2} width={BOX} height={BOX} rx={9} fill={color} />
        <text
          x={x}
          y={wireY(q) + (s.deg !== undefined ? -2 : 5)}
          textAnchor="middle"
          fontSize={15}
          fontWeight={700}
          fill="#fff"
        >
          {text}
        </text>
        {s.deg !== undefined && (
          <text x={x} y={wireY(q) + 13} textAnchor="middle" fontSize={11} fill="#fff">
            {s.deg}°
          </text>
        )}
      </g>
    );
    const dot = (q: number) => <circle key={`dot${q}`} cx={x} cy={wireY(q)} r={6.5} fill={color} />;
    const plus = (q: number) => (
      <g key={`plus${q}`} stroke={color} strokeWidth={2.5}>
        <circle cx={x} cy={wireY(q)} r={14} fill={surface} />
        <path d={`M${x - 14} ${wireY(q)}h28M${x} ${wireY(q) - 14}v28`} />
      </g>
    );
    const cross = (q: number) => (
      <path
        key={`cross${q}`}
        d={`M${x - 8} ${wireY(q) - 8}l16 16m0 -16l-16 16`}
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
      />
    );

    const parts =
      qubits.length === 1
        ? box(target, gateSymbol(s.gate))
        : s.gate === 'SWAP'
          ? qubits.map(cross)
          : s.gate === 'CZ'
            ? qubits.map(dot)
            : s.gate === 'CU1'
              ? [...qubits.slice(0, -1).map(dot), box(target, 'P')]
              : [...qubits.slice(0, -1).map(dot), plus(target)];

    return (
      <g
        key={i}
        role="button"
        tabIndex={0}
        aria-label={`Step ${i + 1}: ${s.label}`}
        aria-pressed={isActive}
        opacity={i < cursor ? 1 : 0.35}
        className="cursor-pointer outline-none [&:focus-visible>rect:first-child]:stroke-2"
        onClick={(e) => {
          e.stopPropagation();
          onScrub(i + 1);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onScrub(i + 1);
          } else if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            onRemove(i);
          }
        }}
      >
        <rect
          x={x - COL / 2 + 3}
          y={Math.min(...ys) - ROW / 2 + 2}
          width={COL - 6}
          height={Math.max(...ys) - Math.min(...ys) + ROW - 4}
          rx={12}
          fill={isActive ? (isDark ? 'rgba(34,211,238,.14)' : 'rgba(79,70,229,.1)') : 'transparent'}
          stroke={isActive ? (isDark ? '#22d3ee' : '#4f46e5') : 'transparent'}
        />
        {qubits.length > 1 && (
          <line x1={x} x2={x} y1={Math.min(...ys)} y2={Math.max(...ys)} stroke={color} strokeWidth={2.5} />
        )}
        {parts}
      </g>
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex">
        <div className="shrink-0">
          {bits.map((b, q) => (
            <div key={q} style={{ height: ROW }} className="flex items-center gap-1 pr-1">
              <button
                type="button"
                aria-pressed={selected === q}
                onClick={() => onSelectQubit(q)}
                title={`Work on qubit ${q}`}
                className={`ql-focus h-9 w-9 rounded-lg text-[13px] font-bold cursor-pointer ${
                  selected === q
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                q{q}
              </button>
              <button
                type="button"
                onClick={() => onToggleBit(q)}
                aria-label={`Qubit ${q} starts as ${b}. Change to ${1 - b}`}
                title={`Starts as ${b}. Click to start as ${1 - b}`}
                className="ql-focus h-9 w-10 rounded-lg border border-slate-300 dark:border-slate-700 font-mono text-[13px] font-semibold cursor-pointer hover:border-indigo-500 dark:hover:border-cyan-400"
              >
                |{b}⟩
              </button>
            </div>
          ))}
        </div>

        <div
          ref={scrollRef}
          className="min-w-0 flex-1 overflow-x-auto"
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            setDropRow(rowAt(e));
          }}
          onDragLeave={() => setDropRow(null)}
          onDrop={(e) => {
            e.preventDefault();
            setDropRow(null);
            onDropGate(e.dataTransfer.getData('text/plain'), rowAt(e));
          }}
        >
          <svg
            width={width}
            height={height}
            role="group"
            aria-label={`Quantum circuit with ${n} qubits and ${steps.length} gates`}
            className="block min-w-full"
          >
            {bits.map((_, q) => (
              <g key={q} onClick={() => onSelectQubit(q)}>
                <rect
                  x={0}
                  y={q * ROW}
                  width="100%"
                  height={ROW}
                  fill={dropRow === q ? (isDark ? 'rgba(34,211,238,.16)' : 'rgba(79,70,229,.12)') : 'transparent'}
                />
                <line
                  x1={0}
                  x2="100%"
                  y1={wireY(q)}
                  y2={wireY(q)}
                  stroke={selected === q ? (isDark ? '#94a3b8' : '#475569') : isDark ? '#334155' : '#cbd5e1'}
                  strokeWidth={2}
                />
              </g>
            ))}
            {steps.map(drawStep)}
            {steps.length === 0 && (
              <g pointerEvents="none">
                <rect x={PAD} y={wireY(0) - 15} width={186} height={30} fill={surface} />
                <text x={PAD + 8} y={wireY(0) + 5} fontSize={14} fill={ink}>
                  Choose a gate to begin
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>

      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[13px]">
          <button
            type="button"
            onClick={onAddQubit}
            disabled={n >= MAX_REGISTER}
            className="ql-btn ql-btn-surface ql-focus h-9 px-3"
          >
            <Plus className="w-4 h-4" /> Qubit
          </button>
          <button
            type="button"
            onClick={onRemoveQubit}
            disabled={n <= 1}
            aria-label="Remove the last qubit"
            title="Remove the last qubit and its gates"
            className="ql-btn ql-btn-surface ql-focus h-9 w-9"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        {active && (
          <div className="flex items-center gap-1.5 text-[13px]">
            <span className="font-semibold mr-1">{active.label}</span>
            <button
              type="button"
              onClick={() => onMove(cursor - 1, -1)}
              disabled={cursor <= 1}
              aria-label="Move this gate earlier"
              title="Move earlier"
              className="ql-btn ql-btn-surface ql-focus h-9 w-9"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onMove(cursor - 1, 1)}
              disabled={cursor >= steps.length}
              aria-label="Move this gate later"
              title="Move later"
              className="ql-btn ql-btn-surface ql-focus h-9 w-9"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onRemove(cursor - 1)}
              className="ql-btn ql-btn-surface ql-focus h-9 px-3 text-rose-700 dark:text-rose-300"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
