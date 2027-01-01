import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ChallengeList, LessonList, PathList, labRow } from '@/components/quantum/LabLinks';
import { LabPage, labCard, labMuted } from '@/components/quantum/LabUI';
import { useAuth } from '@/contexts/AuthContext';
import { labSummary, STUDIO_PATH } from '@/quantum/learningPath';
import { useLabProgress, useProgressOwner } from '@/quantum/progress';
import { encodeCircuitParam, sanitizeCircuit } from '@/quantum/share';
import { listLabProjects, type LabProjectRecord } from '@/services/labProjectService';
import '@/quantum/tokens.css';

const openProject = (p: LabProjectRecord) => {
  const data = p.data as { bits?: unknown; steps?: unknown };
  const circuit = sanitizeCircuit(data.bits, data.steps);
  return circuit
    ? `${STUDIO_PATH}?c=${encodeCircuitParam(circuit.bits, circuit.steps)}&project=${encodeURIComponent(p.id)}`
    : '/quantum-lab/my-projects';
};

/** The student's own view of the lab: where they are, what comes next, saved work. */
export const QuantumLabTab: React.FC = () => {
  const { user, loading } = useAuth();
  useProgressOwner(user?.uid, loading);
  const { groups, next, done } = labSummary(useLabProgress());
  const [projects, setProjects] = useState<LabProjectRecord[] | null>(null);

  useEffect(() => {
    let live = true;
    listLabProjects()
      .then(({ items }) => live && setProjects(items.filter((p) => p.type === 'quantum').slice(0, 5)))
      .catch(() => live && setProjects([]));
    return () => {
      live = false;
    };
  }, [user?.uid]);

  return (
    <div className="ql-root min-h-full bg-[#f4f6fc] dark:bg-[#050816] text-slate-900 dark:text-slate-100 font-sans">
      <LabPage>
        <header className={`${labCard} flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:justify-between`}>
          <div className="min-w-0 flex-1 space-y-4">
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight">Quantum Lab</h1>
            <p className={`max-w-xl leading-relaxed ${labMuted}`}>
              {next
                ? <>{done ? 'Next for you' : 'Start here'}: <strong>{next.title}</strong> ({next.kind.toLowerCase()}).</>
                : 'You finished every topic, lesson and challenge. Build something of your own.'}
            </p>
            <div className="flex flex-wrap gap-3 text-sm">
              <Link to={next?.to ?? STUDIO_PATH} className="ql-btn ql-btn-primary ql-focus h-11 px-5">
                {next ? (done ? 'Continue' : 'Start learning') : 'Open Circuit Studio'} <ArrowRight className="w-4 h-4" />
              </Link>
              {next && (
                <Link to={STUDIO_PATH} className="ql-btn ql-btn-surface ql-focus h-11 px-5">Open Circuit Studio</Link>
              )}
            </div>
          </div>
          <dl className="w-full shrink-0 space-y-4 md:w-72">
            {groups.map((g) => (
              <div key={g.label} className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <dt>{g.label}</dt>
                  <dd className="font-semibold tabular-nums">{g.done} of {g.total}</dd>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
                  <div className="h-full rounded-full bg-indigo-600 dark:bg-cyan-400" style={{ width: `${(g.done / g.total) * 100}%` }} />
                </div>
              </div>
            ))}
          </dl>
        </header>

        <section className="space-y-4">
          <h2 className="font-heading text-xl font-bold">Topics</h2>
          <PathList />
        </section>

        <section className="grid items-start gap-4 lg:grid-cols-3">
          <LessonList />
          <ChallengeList />
          <div className={`${labCard} p-5`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-heading text-lg font-bold">My circuits</h2>
              <Link to="/quantum-lab/my-projects" className="ql-focus text-sm font-semibold text-indigo-700 dark:text-cyan-300 hover:underline">All projects</Link>
            </div>
            {projects?.length ? (
              <div className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
                {projects.map((p) => (
                  <Link key={p.id} to={openProject(p)} className={labRow}>
                    <span className="truncate font-semibold">{p.title}</span>
                    <ArrowRight className="w-4 h-4 shrink-0 text-slate-400" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            ) : (
              <p className={`mt-3 text-sm leading-relaxed ${labMuted}`}>
                {projects ? 'Circuits you save in Circuit Studio appear here.' : 'Loading your circuits…'}
              </p>
            )}
          </div>
        </section>
      </LabPage>
    </div>
  );
};

export default QuantumLabTab;
