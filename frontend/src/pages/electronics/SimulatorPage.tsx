import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, CheckCircle2, Gauge, Zap } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';
import { validateAndBuildNetlist } from '@/electronics/netlist';
import { solveDC } from '@/electronics/mnaSolver';
import {
  SCHEMATIC_STORAGE_KEY,
  STARTER_COMPONENTS,
  STARTER_WIRES,
} from '@/pages/electronics/CircuitDesignerPage';
import type { PlacedComponent, Wire } from '@/electronics/types';

export const SimulatorPage: React.FC = () => {
  const { components, wires } = useMemo(() => {
    try {
      const raw = localStorage.getItem(SCHEMATIC_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { components?: PlacedComponent[]; wires?: Wire[] };
        if (Array.isArray(parsed.components) && Array.isArray(parsed.wires)) {
          return { components: parsed.components, wires: parsed.wires };
        }
      }
    } catch {}
    return { components: STARTER_COMPONENTS, wires: STARTER_WIRES };
  }, []);

  const { netlist, issues } = useMemo(
    () => validateAndBuildNetlist(components, wires),
    [components, wires]
  );
  const dc = useMemo(() => solveDC(netlist), [netlist]);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6 max-w-5xl">
      <SEOHead
        title="DC Circuit Simulator (MNA) | KaizenQ Electronics Lab"
        description="Real Modified Nodal Analysis DC operating point solver reading your live schematic."
      />

      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
            <Gauge className="w-6 h-6 text-amber-500 dark:text-cyan-400" />
            DC Operating Point Simulator
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Solved with Modified Nodal Analysis (MNA) directly from your Circuit Designer schematic.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/quantum-lab/electronics/circuit-designer" className="ql-btn ql-btn-surface ql-focus px-3 py-1.5 text-xs">
            <Zap className="w-3.5 h-3.5" /> Edit Schematic
          </Link>
          <Link to="/quantum-lab/electronics/analysis" className="ql-btn ql-btn-primary ql-focus px-3 py-1.5 text-xs">
            <Activity className="w-3.5 h-3.5" /> Oscilloscope &amp; AC
          </Link>
        </div>
      </header>

      {!dc.ok ? (
        <div className="p-4 rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <strong>Simulation Error:</strong> {dc.error}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
            Converged • {Object.keys(dc.nodeVoltages).length} nodes solved
          </div>

          <section className="space-y-2">
            <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500">
              Node Voltages (Relative to GND = 0 V)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs tabular-nums">
              {Object.entries(dc.nodeVoltages).map(([node, v]) => (
                <div key={node} className="p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-white/60 dark:bg-slate-950/40">
                  <div className="text-[10px] text-slate-500">Node {node}</div>
                  <div className="text-base font-bold text-indigo-700 dark:text-cyan-300">
                    {v.toFixed(3)} V
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500">
              Branch Currents &amp; Power Dissipation
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                    <th className="py-2 pr-4">Element</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Voltage Drop</th>
                    <th className="py-2 pr-4">Current</th>
                    <th className="py-2">Power</th>
                  </tr>
                </thead>
                <tbody>
                  {dc.branches.map((b) => (
                    <tr key={b.id} className="border-b border-slate-200/50 dark:border-slate-800/50">
                      <td className="py-2 pr-4 font-bold">{b.label}</td>
                      <td className="py-2 pr-4">{b.type}</td>
                      <td className="py-2 pr-4">{b.voltageDrop.toFixed(3)} V</td>
                      <td className="py-2 pr-4">{(b.current * 1000).toFixed(3)} mA</td>
                      <td className="py-2">{(b.power * 1000).toFixed(2)} mW</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {issues.length > 0 && (
        <div className="pt-4 border-t border-slate-200/60 dark:border-slate-800/70 space-y-1 text-xs">
          <div className="font-heading font-bold uppercase tracking-wider text-slate-500">
            Netlist Warnings
          </div>
          {issues.map((iss, idx) => (
            <div key={idx} className={iss.severity === 'error' ? 'text-rose-500' : 'text-amber-600 dark:text-amber-400'}>
              • {iss.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SimulatorPage;
