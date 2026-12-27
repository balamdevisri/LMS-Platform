import React, { lazy, Suspense, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Atom,
  BookOpen,
  Bot,
  Cpu,
  FolderKanban,
  GitBranch,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { SEOHead } from '@/components/seo/SEOHead';
import { reducedDensity, replaySteps } from '@/quantum/engine';
import { LESSONS, MISSIONS, PRESETS } from '@/quantum/presets';
import { encodeCircuitParam } from '@/quantum/share';

const QuantumStage3D = lazy(() => import('@/components/quantum/QuantumStage3D'));

export function QuantumLabHub() {
  const { user, userProfile } = useAuth();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const displayName = userProfile?.name || user?.displayName || 'Engineer';

  // Live Bell state preview computed by the real engine
  const bell = useMemo(() => {
    const p = PRESETS[0];
    const st = replaySteps(p.bs, p.seq);
    const reds = p.bs.map((_, i) => reducedDensity(st, i, p.bs.length));
    return { p, st, reds };
  }, []);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
      <SEOHead
        title="KaizenQ Quantum & Electronics Lab | Engineering Simulation Suite"
        description="Interactive Quantum Technology and Electronics Engineering labs inside KaizenQ LMS — 3D Bloch spheres, circuit studio, lessons, digital logic, and analysis."
      />

      {/* Hero Section */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-center pb-8 border-b border-slate-200/60 dark:border-slate-800/70">
        <div className="xl:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 dark:bg-cyan-500/15 text-indigo-700 dark:text-cyan-300 border border-indigo-400/25 dark:border-cyan-400/30 text-[11px] font-mono font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            Welcome back, {displayName}
          </div>

          <h1 className="font-heading text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-[-0.025em] leading-[1.1] text-slate-900 dark:text-white">
            Quantum &amp; Electronics Engineering Lab
          </h1>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            Design and simulate quantum circuits with live 3D Bloch spheres, master core algorithms, and explore the growing Electronics Engineering workspace inside KaizenQ.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/quantum-lab/quantum/circuit-studio"
              className="ql-btn ql-btn-primary ql-focus px-5 py-2.5 text-sm font-heading"
            >
              <Atom className="w-4 h-4" />
              <span>Launch Circuit Studio</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/quantum-lab/electronics"
              className="ql-btn ql-btn-surface ql-focus px-5 py-2.5 text-sm font-heading"
            >
              <Cpu className="w-4 h-4" />
              <span>Explore Electronics Lab</span>
            </Link>
          </div>
        </div>

        {/* Live 3D Hero Preview (Engine-backed Bell State) */}
        <div className="xl:col-span-5">
          <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-white/40 dark:bg-slate-950/40 overflow-hidden">
            <Suspense
              fallback={
                <div className="h-[290px] flex items-center justify-center text-xs font-mono text-slate-500">
                  Loading live 3D Bell state preview…
                </div>
              }
            >
              <QuantumStage3D
                state={bell.st}
                reds={bell.reds}
                conc={1}
                steps={bell.p.seq}
                cursor={bell.p.seq.length}
                replaying={false}
                stageView="bloch"
                isDark={isDark}
                selected={0}
                autoRotate={false}
                animating={false}
                resetSignal={0}
                trailResetKey={0}
                collapseSignal={0}
                onSelect={() => {}}
              />
            </Suspense>
            <div className="px-4 py-2 border-t border-slate-200/60 dark:border-slate-800/70 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span>Live Engine Preview: Bell State |Φ+⟩</span>
              <Link
                to="/quantum-lab/3d"
                className="text-indigo-600 dark:text-cyan-400 font-semibold hover:underline"
              >
                Open Full 3D →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Lab Entry Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link
          to="/quantum-lab/quantum"
          className="ql-focus group p-6 rounded-2xl border border-indigo-200/70 dark:border-cyan-500/25 bg-white/60 dark:bg-slate-950/45 hover:border-indigo-400 dark:hover:border-cyan-400 transition-all space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="p-2.5 rounded-xl bg-indigo-500/10 dark:bg-cyan-500/15 text-indigo-600 dark:text-cyan-300">
              <Atom className="w-6 h-6" />
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              Interactive • Live
            </span>
          </div>
          <h2 className="font-heading text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            Quantum Technology Lab
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Qubits, 3D Bloch spheres, gate matrix explorer, 1–5 qubit circuit studio, OpenQASM 2.0 export, density-matrix noise, and algorithm walkthroughs.
          </p>
        </Link>

        <Link
          to="/quantum-lab/electronics"
          className="ql-focus group p-6 rounded-2xl border border-amber-200/70 dark:border-violet-500/25 bg-white/60 dark:bg-slate-950/45 hover:border-amber-400 dark:hover:border-violet-400 transition-all space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="p-2.5 rounded-xl bg-amber-500/10 dark:bg-violet-500/15 text-amber-600 dark:text-violet-300">
              <Cpu className="w-6 h-6" />
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-700 dark:text-violet-300">
              Phases 4–6 Roadmap
            </span>
          </div>
          <h2 className="font-heading text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            Electronics Engineering Lab
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Component library, 2D schematic designer, MNA/SPICE simulation pipeline, oscilloscope &amp; Bode analysis, digital logic, and PCB Studio.
          </p>
        </Link>
      </section>

      {/* Quick Start Experiments & Learning Modules */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-8 pt-4 border-t border-slate-200/60 dark:border-slate-800/70">
        {/* Recent / Quick Experiments */}
        <div className="space-y-3">
          <h3 className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-500 dark:text-cyan-400" />
            Quick-Launch Circuits
          </h3>
          <div className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
            {PRESETS.map((p) => {
              const encoded = encodeCircuitParam(p.bs, p.seq);
              return (
                <Link
                  key={p.id}
                  to={`/quantum-lab/quantum/circuit-studio?c=${encodeURIComponent(encoded)}`}
                  className="ql-focus py-2.5 flex items-center justify-between gap-2 text-xs hover:text-indigo-600 dark:hover:text-cyan-300"
                >
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-100">{p.label}</div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {p.bs.length} qubits • {p.seq.length} gates
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Popular Algorithm Lessons */}
        <div className="space-y-3">
          <h3 className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5 text-indigo-500 dark:text-cyan-400" />
            Interactive Lessons
          </h3>
          <div className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
            {LESSONS.map((lesson) => (
              <Link
                key={lesson.id}
                to="/quantum-lab/quantum/algorithms"
                className="ql-focus py-2.5 flex items-center justify-between gap-2 text-xs hover:text-indigo-600 dark:hover:text-cyan-300"
              >
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-100">
                    {lesson.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lesson.qubits} qubits • {lesson.steps.length} steps
                  </div>
                </div>
                <BookOpen className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              </Link>
            ))}
          </div>
        </div>

        {/* Featured Challenges & Workspaces */}
        <div className="space-y-3">
          <h3 className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-emerald-500 dark:text-violet-400" />
            Featured Challenges
          </h3>
          <div className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
            {MISSIONS.slice(0, 3).map((m) => (
              <Link
                key={m.id}
                to="/quantum-lab/challenges"
                className="ql-focus py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="font-semibold text-slate-800 dark:text-slate-100">{m.title}</div>
                <span className="font-mono text-[11px] text-amber-600 dark:text-amber-300 font-semibold">
                  +{m.pts} XP
                </span>
              </Link>
            ))}
          </div>
          <div className="pt-2 flex flex-wrap gap-2">
            <Link
              to="/quantum-lab/my-projects"
              className="ql-btn ql-btn-surface ql-focus px-3 py-1.5 text-[11px]"
            >
              <FolderKanban className="w-3.5 h-3.5" />
              My Projects
            </Link>
            <Link
              to="/quantum-lab/ai-assistant"
              className="ql-btn ql-btn-surface ql-focus px-3 py-1.5 text-[11px]"
            >
              <Bot className="w-3.5 h-3.5" />
              AI Assistant
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export default QuantumLabHub;
