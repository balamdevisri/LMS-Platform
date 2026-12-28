import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, CheckCircle2, Circle, Download, FileBarChart2, Route, Target } from 'lucide-react';
import { toast } from 'sonner';
import { SEOHead } from '@/components/seo/SEOHead';
import { MISSIONS } from '@/quantum/presets';
import { PAR_CHALLENGES } from '@/components/quantum/ChallengePanel';
import { validateAndBuildNetlist } from '@/electronics/netlist';
import { solveDC } from '@/electronics/mnaSolver';
import { SCHEMATIC_STORAGE_KEY, STARTER_COMPONENTS, STARTER_WIRES } from '@/pages/electronics/CircuitDesignerPage';
import type { PlacedComponent, Wire } from '@/electronics/types';

export const LearningPathsPage: React.FC = () => (
  <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6 max-w-4xl">
    <SEOHead title="Lab Learning Paths | KaizenQ" description="Structured roadmaps for Quantum Computing and Electronics Engineering." />
    <header className="space-y-1 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
      <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
        <Route className="w-6 h-6 text-indigo-600 dark:text-cyan-400" />
        Learning Paths
      </h1>
    </header>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="p-5 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 space-y-2">
        <h2 className="font-heading text-base font-bold">Quantum Computing Foundations</h2>
        <p className="text-xs text-slate-600 dark:text-slate-300">Fundamentals → Bloch Sphere → Gates → Circuit Studio → Algorithms &amp; BB84 → Measurement.</p>
        <Link to="/quantum-lab/quantum/fundamentals" className="text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline">Start Track →</Link>
      </div>
      <div className="p-5 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 space-y-2">
        <h2 className="font-heading text-base font-bold">Electronics &amp; Circuit Simulation</h2>
        <p className="text-xs text-slate-600 dark:text-slate-300">Components → Schematic Editor → DC MNA Simulator → Oscilloscope/Bode → Digital Logic → PCB Studio.</p>
        <Link to="/quantum-lab/electronics" className="text-xs font-semibold text-amber-600 dark:text-violet-400 hover:underline">Start Track →</Link>
      </div>
    </div>
  </div>
);

export const ChallengesHubPage: React.FC = () => (
  <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6 max-w-4xl">
    <SEOHead title="Quantum & Electronics Challenges | KaizenQ" description="Solve target-state quantum challenges and earn XP." />
    <header className="space-y-1 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
      <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
        <Target className="w-6 h-6 text-amber-500 dark:text-cyan-400" />
        Lab Challenges
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-300">Launch Circuit Studio in Challenge mode to complete these missions.</p>
    </header>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {[...MISSIONS, ...PAR_CHALLENGES.map((c) => ({ id: c.id, title: `${c.title} (Par ${c.par})`, pts: c.pts, hint: c.hint }))].map((m) => (
        <div key={m.id} className="p-4 rounded-xl border border-slate-200/70 dark:border-slate-800/80 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>{m.title}</span>
            <span className="font-mono text-amber-600 dark:text-amber-300">+{m.pts} XP</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.hint}</p>
        </div>
      ))}
    </div>
    <Link to="/quantum-lab/quantum/circuit-studio" className="ql-btn ql-btn-primary ql-focus px-4 py-2 text-xs">
      Open Challenge Studio <ArrowRight className="w-3.5 h-3.5" />
    </Link>
  </div>
);

export const LabReportsPage: React.FC = () => {
  const [title, setTitle] = useState('Voltage Divider DC Operating Point Report');
  const [notes, setNotes] = useState('Verified KVL/KCL node voltages using KaizenQ Modified Nodal Analysis solver.');

  const snapshot = useMemo(() => {
    let components: PlacedComponent[] = STARTER_COMPONENTS;
    let wires: Wire[] = STARTER_WIRES;
    try {
      const raw = localStorage.getItem(SCHEMATIC_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { components?: PlacedComponent[]; wires?: Wire[] };
        if (Array.isArray(parsed.components) && Array.isArray(parsed.wires)) {
          components = parsed.components;
          wires = parsed.wires;
        }
      }
    } catch {}
    const { netlist, issues } = validateAndBuildNetlist(components, wires);
    const dc = solveDC(netlist);
    return { netlist, issues, dc };
  }, []);

  const exportMarkdown = () => {
    const lines = [
      `# ${title}`,
      ``,
      `- **Generated:** ${new Date().toISOString()}`,
      `- **Platform:** KaizenQ Quantum & Electronics Lab`,
      `- **Nodes:** ${snapshot.netlist.nodes.join(', ') || 'None'}`,
      `- **Elements:** ${snapshot.netlist.elements.length}`,
      ``,
      `## DC Operating Point Results`,
      ...(snapshot.dc.ok
        ? [
            ...Object.entries(snapshot.dc.nodeVoltages).map(([n, v]) => `- Node \`${n}\`: **${v.toFixed(3)} V**`),
            ``,
            `## Branch Measurements`,
            ...snapshot.dc.branches.map((b) => `- \`${b.label}\` (${b.type}): ΔV = ${b.voltageDrop.toFixed(3)} V, I = ${(b.current * 1000).toFixed(3)} mA, P = ${(b.power * 1000).toFixed(2)} mW`),
          ]
        : [`- Error: ${snapshot.dc.error}`]),
      ``,
      `## Student Observations`,
      notes,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaizenq-lab-report.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Lab report downloaded as Markdown.');
  };

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5 max-w-4xl">
      <SEOHead title="Lab Reports | KaizenQ" description="Generate exportable Markdown lab reports from real simulation output." />
      <header className="space-y-1 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
          <FileBarChart2 className="w-6 h-6 text-indigo-600 dark:text-cyan-400" />
          Lab Reports
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Export grounded Markdown lab reports populated with your live MNA simulation output.
        </p>
      </header>

      <div className="space-y-3">
        <label className="block space-y-1 text-xs">
          <span className="font-semibold">Report Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="ql-focus w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900" />
        </label>
        <label className="block space-y-1 text-xs">
          <span className="font-semibold">Observations &amp; Conclusion</span>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="ql-focus w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900" />
        </label>
        <button type="button" onClick={exportMarkdown} className="ql-btn ql-btn-primary ql-focus px-4 py-2 text-xs">
          <Download className="w-3.5 h-3.5" /> Download Markdown Report
        </button>
      </div>
    </div>
  );
};

export const AchievementsPage: React.FC = () => {
  const hasSchematic = useMemo(() => {
    try {
      return Boolean(localStorage.getItem(SCHEMATIC_STORAGE_KEY));
    } catch {
      return false;
    }
  }, []);

  const savedSteps = useMemo(() => {
    try {
      const raw = localStorage.getItem('kq_lab_projects_v1');
      const items = raw ? JSON.parse(raw) : [];
      return items.flatMap((p: any) => p?.data?.steps ?? []);
    } catch { return []; }
  }, []);
  const hasGate = (g: string) => savedSteps.some((s: any) => s?.gate === g);
  const badges = [
    { id: 'q-super', title: 'Superposition Explorer', desc: 'Save a circuit using Hadamard (H) in My Projects.', earned: hasGate('H') },
    { id: 'q-bell', title: 'Bell Entangler', desc: 'Save a circuit using H + CNOT in My Projects.', earned: hasGate('H') && hasGate('CNOT') },
    { id: 'q-ghz', title: 'GHZ Architect', desc: 'Save a 3-qubit circuit with two CNOT gates.', earned: savedSteps.filter((s: any) => s?.gate === 'CNOT').length >= 2 },
    { id: 'e-dc', title: 'Ohm & Kirchhoff Verified', desc: 'Build and validate a schematic in Circuit Designer.', earned: hasSchematic },
    { id: 'e-bode', title: 'Frequency Analyst', desc: 'Explore RC cutoff frequency in Oscilloscope & Analysis.', earned: false },
    { id: 'e-adder', title: 'Digital Logic Builder', desc: 'Verify a Full Adder truth table.', earned: false },
  ];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5 max-w-4xl">
      <SEOHead title="Lab Achievements | KaizenQ" description="Track badges and milestones across Quantum and Electronics labs." />
      <header className="space-y-1 pb-4 border-b border-slate-200/60 dark:border-slate-800/70">
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold flex items-center gap-2">
          <Award className="w-6 h-6 text-amber-500 dark:text-cyan-400" />
          Achievements
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Milestone badges across Quantum Technology and Electronics Engineering tracks.
        </p>
      </header>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {badges.map((b) => (
          <div key={b.id} className="p-4 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-white/55 dark:bg-slate-950/40 flex items-start gap-2.5">
            {b.earned ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            ) : (
              <Circle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-heading text-xs font-bold">{b.title}</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{b.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
