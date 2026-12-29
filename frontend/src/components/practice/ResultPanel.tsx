import React, { useEffect, useState } from 'react';
import { CheckCircle2, EyeOff, Loader2, XCircle } from 'lucide-react';
import type { Challenge, TestRunSummary } from '../../services/practice/practiceEngine';
import type { CompilationResult } from '../../services/compiler/compilerService';
import type { CodeFlowNode } from '../../utils/codeFlowGenerator';
import { errorHint, errorLine, runTime } from './ideHelpers';

const CODE = 'font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words';
const BOX = `${CODE} rounded-lg bg-slate-100 dark:bg-slate-800/70 px-3.5 py-2.5 text-slate-900 dark:text-slate-100`;

export const RunningNote: React.FC<{ text: string }> = ({ text }) => (
  <p role="status" className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
    <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden />
    {text}
  </p>
);

const ErrorBox: React.FC<{ message: string; onGoToLine: (line: number) => void }> = ({ message, onGoToLine }) => {
  const line = errorLine(message);
  const hint = errorHint(message);
  return (
    <div className="space-y-2.5">
      <pre className={`${CODE} rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-rose-900 dark:text-rose-200`}>{message}</pre>
      {(hint || line) && (
        <p className="text-sm text-slate-700 dark:text-slate-300">
          {hint}{' '}
          {line && (
            <button type="button" onClick={() => onGoToLine(line)} className="font-medium text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer">
              Go to line {line}
            </button>
          )}
        </p>
      )}
    </div>
  );
};

const Field: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <p className="mb-1 text-xs text-slate-600 dark:text-slate-400">{label}</p>
    <pre className={BOX}>{value || '(empty)'}</pre>
  </div>
);

const chip = (selected: boolean) =>
  `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm cursor-pointer ${
    selected
      ? 'bg-slate-200 dark:bg-slate-700 font-medium text-slate-900 dark:text-white'
      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
  }`;

/** The sample tests, before anything has run. Hidden tests only show that they exist. */
export const TestCaseList: React.FC<{ challenge: Challenge }> = ({ challenge }) => {
  const [selected, setSelected] = useState(0);
  const samples = challenge.testCases.filter((t) => !t.isPrivate);
  const hidden = challenge.testCases.length - samples.length;
  const test = samples[selected] || samples[0];
  useEffect(() => setSelected(0), [challenge.id]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {samples.map((t, i) => (
          <button key={t.id} type="button" aria-pressed={t === test} onClick={() => setSelected(i)} className={chip(t === test)}>
            Test {i + 1}
          </button>
        ))}
        {hidden > 0 && (
          <span className="ml-1 text-sm text-slate-500 dark:text-slate-400">
            and {hidden} hidden, checked when you submit
          </span>
        )}
      </div>
      {test && (
        <>
          <Field label="Input" value={test.input} />
          <Field label="Expected output" value={test.expectedOutput} />
        </>
      )}
    </div>
  );
};

interface TestResultProps {
  summary: TestRunSummary;
  submitted: boolean;
  onGoToLine: (line: number) => void;
  onNext?: () => void;
}

export const TestResult: React.FC<TestResultProps> = ({ summary, submitted, onGoToLine, onNext }) => {
  const cases = summary.testCaseResults;
  const firstFailed = Math.max(0, cases.findIndex((c) => !c.passed));
  const [selected, setSelected] = useState(firstFailed);
  useEffect(() => setSelected(firstFailed), [summary, firstFailed]);

  if (!summary.judged) {
    return (
      <p role="alert" className="text-sm text-amber-900 dark:text-amber-200">
        {summary.error || 'Your code could not be checked right now. Please try again.'} This does not count as an attempt.
      </p>
    );
  }
  const test = cases[selected];
  // When nothing ran, one error explains every test.
  const failedToRun = Boolean(summary.error) && summary.passedCount === 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3" role="status">
        <p className={`flex items-center gap-2 text-base font-semibold ${summary.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
          {summary.passed ? <CheckCircle2 className="w-5 h-5" aria-hidden /> : <XCircle className="w-5 h-5" aria-hidden />}
          {summary.passed
            ? submitted ? 'Solved. All tests passed' : 'Sample tests passed. Ready to submit'
            : failedToRun ? 'Your code did not run'
            : `${summary.passedCount} of ${summary.totalCount} tests passed`}
          {!failedToRun && <span className="font-normal text-sm text-slate-500 dark:text-slate-400">{runTime(summary.runTimeMs)}</span>}
        </p>
        {summary.passed && submitted && onNext && (
          <button type="button" onClick={onNext} className="rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-sm font-medium text-white cursor-pointer">
            Next problem
          </button>
        )}
      </div>

      {summary.error && <ErrorBox message={summary.error} onGoToLine={onGoToLine} />}

      {!failedToRun && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {cases.map((c, i) => (
              <button key={c.testCaseId} type="button" aria-pressed={i === selected} onClick={() => setSelected(i)} className={chip(i === selected)}>
                {c.passed
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-label="Passed" />
                  : <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" aria-label="Failed" />}
                {c.isPrivate ? 'Hidden' : 'Test'} {i + 1}
              </button>
            ))}
          </div>
          {test?.isPrivate ? (
            <p className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <EyeOff className="w-4 h-4" aria-hidden />
              {test.passed ? 'This hidden test passed.' : 'This hidden test failed. Think about very small, very large or unusual inputs.'}
            </p>
          ) : test && (
            <div className="space-y-3">
              <Field label="Input" value={test.input} />
              <Field label="Your output" value={test.actual} />
              <Field label="Expected output" value={test.expected} />
            </div>
          )}
        </>
      )}
      {summary.printed && <Field label="Printed by your code" value={summary.printed} />}
    </div>
  );
};

export const ProgramOutput: React.FC<{ result: CompilationResult | null; onGoToLine: (line: number) => void }> = ({
  result, onGoToLine,
}) => {
  if (!result) return <p className="text-sm text-slate-600 dark:text-slate-400">Press Run to see what your code prints.</p>;
  if (result.previewHtml) {
    return <iframe title="Page preview" srcDoc={result.previewHtml} sandbox="allow-scripts" className="w-full h-full min-h-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-white" />;
  }
  const error = result.success ? '' : [result.compileOutput, result.stderr].filter(Boolean).join('\n').trim();
  if (result.serviceUnavailable) return <p role="alert" className="text-sm text-amber-900 dark:text-amber-200">{error}</p>;
  return (
    <div className="space-y-3">
      {result.stdout && <pre className={`${CODE} text-slate-900 dark:text-slate-100`}>{result.stdout}</pre>}
      {error && <ErrorBox message={error} onGoToLine={onGoToLine} />}
      <p role="status" className="text-sm text-slate-500 dark:text-slate-400">
        {error ? 'Stopped with an error' : result.stdout ? 'Finished' : 'Finished without printing anything'}, {runTime(result.executionTimeMs)}
      </p>
    </div>
  );
};

export const CodeFlow: React.FC<{ steps: CodeFlowNode[]; onGoToLine: (line: number) => void }> = ({ steps, onGoToLine }) => {
  if (steps.length === 0) return <p className="text-sm text-slate-600 dark:text-slate-400">Write some code to see its steps here.</p>;
  return (
    <ol className="space-y-1">
      {steps.map((s, i) => (
        <li key={s.id}>
          <button
            type="button"
            disabled={!s.lineNum}
            onClick={() => s.lineNum && onGoToLine(s.lineNum)}
            className="w-full flex items-baseline gap-3 rounded-lg px-2.5 py-2 text-left enabled:hover:bg-slate-100 dark:enabled:hover:bg-slate-800 enabled:cursor-pointer"
          >
            <span className="w-6 shrink-0 text-right text-sm tabular-nums text-slate-500 dark:text-slate-400">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-mono text-[13px] text-slate-900 dark:text-white break-words">{s.label}</span>
              <span className="block text-sm text-slate-600 dark:text-slate-400">{s.description}</span>
            </span>
            {s.lineNum && <span className="shrink-0 text-sm text-slate-500 dark:text-slate-400">Line {s.lineNum}</span>}
          </button>
        </li>
      ))}
    </ol>
  );
};
