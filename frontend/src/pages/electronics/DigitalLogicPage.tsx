import React, { useMemo, useState } from 'react';
import { Binary } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';

type LogicMode = 'AND' | 'OR' | 'NAND' | 'NOR' | 'XOR' | 'XNOR' | 'HALF_ADDER' | 'FULL_ADDER';

const MODES: Array<{ id: LogicMode; label: string; expr: string; desc: string; usesCin?: boolean }> = [
  { id: 'AND', label: 'AND', expr: 'Y = A · B', desc: 'Outputs 1 only when both inputs A and B are 1.' },
  { id: 'OR', label: 'OR', expr: 'Y = A + B', desc: 'Outputs 1 when at least one input is 1.' },
  { id: 'NAND', label: 'NAND', expr: 'Y = (A · B)′', desc: 'Universal gate: inverted AND.' },
  { id: 'NOR', label: 'NOR', expr: 'Y = (A + B)′', desc: 'Universal gate: inverted OR.' },
  { id: 'XOR', label: 'XOR', expr: 'Y = A ⊕ B', desc: 'Outputs 1 when inputs differ (modulo-2 sum).' },
  { id: 'XNOR', label: 'XNOR', expr: 'Y = (A ⊕ B)′', desc: 'Equivalence gate: outputs 1 when inputs match.' },
  { id: 'HALF_ADDER', label: 'Half Adder', expr: 'S = A ⊕ B,  C = A · B', desc: 'Adds two single bits producing Sum (S) and Carry (C).' },
  { id: 'FULL_ADDER', label: 'Full Adder', expr: 'S = A ⊕ B ⊕ Cin,  Cout = AB + Cin(A ⊕ B)', desc: 'Adds two bits plus Carry-in (Cin).', usesCin: true },
];

function evalLogic(mode: LogicMode, a: number, b: number, cin: number) {
  switch (mode) {
    case 'AND': return { y: a & b };
    case 'OR': return { y: a | b };
    case 'NAND': return { y: (a & b) ^ 1 };
    case 'NOR': return { y: (a | b) ^ 1 };
    case 'XOR': return { y: a ^ b };
    case 'XNOR': return { y: (a ^ b) ^ 1 };
    case 'HALF_ADDER': return { sum: a ^ b, carry: a & b };
    case 'FULL_ADDER': return { sum: a ^ b ^ cin, carry: (a & b) | (cin & (a ^ b)) };
  }
}

export const DigitalLogicPage: React.FC = () => {
  const [mode, setMode] = useState<LogicMode>('FULL_ADDER');
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const [cin, setCin] = useState(1);

  const info = MODES.find((m) => m.id === mode)!;
  const isAdder = mode === 'HALF_ADDER' || mode === 'FULL_ADDER';
  const current = evalLogic(mode, a, b, cin);

  const rows = useMemo(() => {
    const out: Array<{ a: number; b: number; cin: number; res: ReturnType<typeof evalLogic> }> = [];
    const cValues = info.usesCin ? [0, 1] : [0];
    for (const av of [0, 1]) {
      for (const bv of [0, 1]) {
        for (const cv of cValues) {
          out.push({ a: av, b: bv, cin: cv, res: evalLogic(mode, av, bv, cv) });
        }
      }
    }
    return out;
  }, [mode, info.usesCin]);

  return (
    <div className="w-full min-h-[calc(100vh-56px)] font-sans p-4 flex flex-col gap-4 bg-[#f4f6fc] dark:bg-[#050816] text-slate-900 dark:text-slate-100">
      <SEOHead
        title="Digital Logic Designer | KaizenQ Electronics Lab"
        description="Interactive logic gates, Half/Full Adders, Boolean expressions, and live truth tables."
      />

      <div className="space-y-1 pb-2 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-lg font-semibold flex items-center gap-2">
          <Binary className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
          Digital Logic Designer
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Toggle binary inputs, inspect Boolean equations, and verify live truth tables.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`h-8 px-3 rounded-lg text-xs font-medium cursor-pointer border ${
              mode === m.id
                ? 'bg-cyan-600 border-cyan-600 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* Interactive Controls */}
        <div className="space-y-4 p-5 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white/55 dark:bg-slate-950/40">
          <div>
            <div className="font-mono text-xs text-indigo-600 dark:text-cyan-400 font-bold">{info.expr}</div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{info.desc}</p>
          </div>

          <div className="flex flex-wrap gap-3">
            {[
              { label: 'Input A', val: a, toggle: () => setA((v) => 1 - v) },
              { label: 'Input B', val: b, toggle: () => setB((v) => 1 - v) },
              ...(info.usesCin ? [{ label: 'Carry In', val: cin, toggle: () => setCin((v) => 1 - v) }] : []),
            ].map((inp) => (
              <button
                key={inp.label}
                type="button"
                onClick={inp.toggle}
                className={`ql-btn ql-focus px-4 py-2.5 flex-col font-mono ${
                  inp.val
                    ? 'bg-emerald-500 text-white border border-emerald-400'
                    : 'ql-btn-surface'
                }`}
              >
                <span className="text-[10px] opacity-85">{inp.label}</span>
                <span className="text-lg font-bold leading-tight">{inp.val}</span>
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800/70 flex flex-wrap gap-4 font-mono text-sm">
            {isAdder ? (
              <>
                <span>Sum = <strong className={current.sum ? 'text-emerald-500' : 'text-slate-400'}>{current.sum}</strong></span>
                <span>Carry = <strong className={current.carry ? 'text-amber-500' : 'text-slate-400'}>{current.carry}</strong></span>
              </>
            ) : (
              <span>Output Y = <strong className={current.y ? 'text-emerald-500' : 'text-slate-400'}>{current.y}</strong></span>
            )}
          </div>
        </div>

        {/* Live Truth Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono border-collapse tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                <th className="py-2 pr-3">A</th>
                <th className="py-2 pr-3">B</th>
                {info.usesCin && <th className="py-2 pr-3">Cin</th>}
                {isAdder ? (
                  <>
                    <th className="py-2 pr-3">Sum</th>
                    <th className="py-2">Carry</th>
                  </>
                ) : (
                  <th className="py-2">Y</th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const isActive = r.a === a && r.b === b && (!info.usesCin || r.cin === cin);
                return (
                  <tr
                    key={i}
                    className={`border-b border-slate-200/40 dark:border-slate-800/50 ${
                      isActive ? 'bg-indigo-500/12 dark:bg-cyan-500/15 font-bold' : ''
                    }`}
                  >
                    <td className="py-1.5 pr-3">{r.a}</td>
                    <td className="py-1.5 pr-3">{r.b}</td>
                    {info.usesCin && <td className="py-1.5 pr-3">{r.cin}</td>}
                    {isAdder ? (
                      <>
                        <td className="py-1.5 pr-3 text-emerald-600 dark:text-emerald-400">{r.res.sum}</td>
                        <td className="py-1.5 text-amber-600 dark:text-amber-300">{r.res.carry}</td>
                      </>
                    ) : (
                      <td className="py-1.5 text-indigo-600 dark:text-cyan-300">{r.res.y}</td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DigitalLogicPage;
