import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, Clock, XCircle } from 'lucide-react';
import type { Attempt, Challenge } from '../../services/practice/practiceEngine';
import { SUPPORTED_LANGUAGES } from '../../services/compiler/compilerService';
import { Tabs } from './IdeTabs';

export type ProblemTab = 'description' | 'hints' | 'submissions';

interface ProblemPanelProps {
  challenge: Challenge;
  activeTab: ProblemTab;
  onTabChange: (tab: ProblemTab) => void;
  submissions: Attempt[];
  onLoadCode: (attempt: Attempt) => void;
}

export const DIFFICULTY_STYLE: Record<string, string> = {
  Easy: 'text-emerald-700 dark:text-emerald-400',
  Medium: 'text-amber-700 dark:text-amber-400',
  Hard: 'text-rose-700 dark:text-rose-400',
};

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{children}</h3>
);

const Example: React.FC<{ input: string; output: string }> = ({ input, output }) => (
  <dl className="rounded-lg bg-slate-100 dark:bg-slate-800/70 px-4 py-3 text-sm space-y-2">
    {[['Input', input], ['Output', output]].map(([label, value]) => (
      <div key={label}>
        <dt className="text-xs text-slate-600 dark:text-slate-400">{label}</dt>
        <dd className="font-mono text-[13px] text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words">{value}</dd>
      </div>
    ))}
  </dl>
);

export const ProblemPanel: React.FC<ProblemPanelProps> = ({
  challenge, activeTab, onTabChange, submissions, onLoadCode,
}) => {
  const [openHints, setOpenHints] = useState<number[]>([]);
  const examples = [
    { input: challenge.sampleInput, output: challenge.sampleOutput },
    ...challenge.testCases
      .filter((tc) => !tc.isPrivate && tc.input !== challenge.sampleInput)
      .slice(0, 2)
      .map((tc) => ({ input: tc.input, output: tc.expectedOutput })),
  ];

  return (
    <section aria-label="Problem" className="h-full flex flex-col min-w-0 bg-white dark:bg-slate-900">
      <Tabs
        label="Problem sections"
        active={activeTab}
        onChange={onTabChange}
        tabs={[
          { id: 'description', label: 'Description' },
          { id: 'hints', label: 'Hints' },
          { id: 'submissions', label: 'Submissions', count: submissions.length },
        ]}
      />
      <div role="tabpanel" className="flex-1 overflow-y-auto px-5 py-5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
        {activeTab === 'description' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{challenge.title}</h2>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className={`font-medium ${DIFFICULTY_STYLE[challenge.difficulty] || ''}`}>{challenge.difficulty}</span>
                <span>{challenge.topic}</span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4" aria-hidden />
                  {challenge.estimatedTime}
                </span>
              </p>
            </div>
            <p>{challenge.explanation}</p>
            <div className="space-y-2">
              <p><strong className="font-semibold text-slate-900 dark:text-white">Input:</strong> {challenge.inputFormat}</p>
              <p><strong className="font-semibold text-slate-900 dark:text-white">Output:</strong> {challenge.outputFormat}</p>
            </div>
            <div className="space-y-3">
              <Heading>Examples</Heading>
              {examples.map((e) => <Example key={e.input} {...e} />)}
            </div>
            {challenge.constraints.length > 0 && (
              <div className="space-y-2">
                <Heading>Limits</Heading>
                <ul className="list-disc pl-5 space-y-1 text-sm">
                  {challenge.constraints.map((c) => <li key={c}>{c}</li>)}
                </ul>
              </div>
            )}
            {challenge.learningObjectives.length > 0 && (
              <div className="space-y-2">
                <Heading>What you will practise</Heading>
                <ul className="list-disc pl-5 space-y-1 text-sm">
                  {challenge.learningObjectives.map((o) => <li key={o}>{o}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTab === 'hints' && (
          challenge.hints.length === 0 ? <p>There are no hints for this problem.</p> : (
            <div className="space-y-3">
              <p className="text-sm">Try on your own first. Open one hint at a time if you are stuck.</p>
              {challenge.hints.map((hint, i) => {
                const open = openHints.includes(i);
                return (
                  <div key={hint} className="rounded-lg border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenHints(open ? openHints.filter((n) => n !== i) : [...openHints, i])}
                      className="w-full px-4 py-3 flex items-center justify-between text-sm font-medium text-slate-900 dark:text-white cursor-pointer"
                    >
                      Hint {i + 1}
                      <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
                    </button>
                    {open && <p className="px-4 pb-4 text-sm">{hint}</p>}
                  </div>
                );
              })}
            </div>
          )
        )}

        {activeTab === 'submissions' && (
          submissions.length === 0 ? (
            <p>Nothing submitted yet. When your code passes the sample tests, press Submit to check it against all tests.</p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {submissions.map((s) => (
                <li key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`flex items-center gap-2 text-sm font-medium ${s.result === 'Passed' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                      {s.result === 'Passed' ? <CheckCircle2 className="w-4 h-4" aria-hidden /> : <XCircle className="w-4 h-4" aria-hidden />}
                      {s.passedCount} of {s.totalCount} tests passed
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {SUPPORTED_LANGUAGES[s.language]?.name || s.language}, {new Date(s.timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </p>
                  </div>
                  <button type="button" onClick={() => onLoadCode(s)} className="shrink-0 text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer">
                    Open code
                  </button>
                </li>
              ))}
            </ul>
          )
        )}
      </div>
    </section>
  );
};
