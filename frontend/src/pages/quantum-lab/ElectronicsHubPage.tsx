import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Binary, Boxes, Cpu, Gauge, Layers, Zap } from 'lucide-react';
import { SEOHead } from '@/components/seo/SEOHead';

const ELECTRONICS_MODULES = [
  { to: '/quantum-lab/electronics/components', title: 'Component Library', desc: 'Passive, Active, Sources, Digital ICs, Instruments, and Microcontrollers.', icon: Boxes, phase: 'Phase 4' },
  { to: '/quantum-lab/electronics/circuit-designer', title: 'Circuit Designer', desc: '2D precision schematic editor with grid snapping, wiring, junctions, and export.', icon: Zap, phase: 'Phase 4' },
  { to: '/quantum-lab/electronics/simulator', title: 'Circuit Simulator', desc: 'Validated netlist + Modified Nodal Analysis (DC, AC, Transient) solver.', icon: Gauge, phase: 'Phase 5' },
  { to: '/quantum-lab/electronics/digital-logic', title: 'Digital Logic Designer', desc: 'Logic gates, live truth tables, Boolean simplification, K-maps, and flip-flops.', icon: Binary, phase: 'Phase 6' },
  { to: '/quantum-lab/electronics/analysis', title: 'Oscilloscope & Analysis', desc: 'Multi-channel time-domain waveforms, Bode plots, and branch measurements.', icon: Activity, phase: 'Phase 5' },
  { to: '/quantum-lab/electronics/pcb-studio', title: 'PCB Studio', desc: 'Board dimensions, footprints, traces, vias, DRC checks, and 2D/3D preview.', icon: Layers, phase: 'Phase 6' },
];

export const ElectronicsHubPage: React.FC = () => (
  <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
    <SEOHead title="Electronics Engineering Lab | KaizenQ" description="Component library, 2D schematic designer, simulator, digital logic, and PCB Studio." />
    <header className="space-y-2 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
      <div className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-600 dark:text-violet-400">
        <Cpu className="w-4 h-4" /> Electronics Engineering Track
      </div>
      <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
        Electronics Engineering Hub
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
        Extensible schematic design, circuit simulation, digital logic, and PCB workspace inside KaizenQ. Modules roll out incrementally across Phases 4–6.
      </p>
    </header>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {ELECTRONICS_MODULES.map((m) => {
        const Icon = m.icon;
        return (
          <Link
            key={m.to}
            to={m.to}
            className="ql-focus group p-5 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/40 hover:border-amber-400 dark:hover:border-violet-400 transition-colors space-y-2"
          >
            <div className="flex items-center justify-between">
              <Icon className="w-5 h-5 text-amber-600 dark:text-violet-400" />
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/10 text-amber-700 dark:text-violet-300">
                {m.phase}
              </span>
            </div>
            <h2 className="font-heading text-sm font-bold flex items-center gap-1.5">
              {m.title}
              <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:translate-x-0.5 transition-transform" />
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">{m.desc}</p>
          </Link>
        );
      })}
    </div>
  </div>
);

interface ElectronicsSectionPageProps {
  title: string;
  phase: string;
  description: string;
  highlights: string[];
}

export const ElectronicsSectionPage: React.FC<ElectronicsSectionPageProps> = ({
  title,
  phase,
  description,
  highlights,
}) => (
  <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6 max-w-4xl">
    <SEOHead title={`${title} | KaizenQ Electronics Lab`} description={description} />
    <header className="space-y-2 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
      <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-violet-300">
        Scheduled for {phase}
      </span>
      <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">{title}</h1>
      <p className="text-sm text-slate-600 dark:text-slate-300">{description}</p>
    </header>
    <div className="space-y-2">
      <h2 className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
        Planned Capabilities (Verified Solver Output Only)
      </h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700 dark:text-slate-200">
        {highlights.map((h) => (
          <li key={h} className="py-1.5 border-b border-slate-200/50 dark:border-slate-800/60 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-cyan-400 shrink-0" />
            <span>{h}</span>
          </li>
        ))}
      </ul>
    </div>
    <Link to="/quantum-lab/electronics" className="ql-btn ql-btn-surface ql-focus px-4 py-2 text-xs">
      ← Back to Electronics Hub
    </Link>
  </div>
);
