import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, Loader2, Moon, Pause, Play, Search, Send, Square, Sun, Timer } from 'lucide-react';
import type { Challenge } from '../../services/practice/practiceEngine';
import { DIFFICULTY_STYLE } from './ProblemPanel';

export type WorkspaceMode = 'problem' | 'free';

const ICON_BUTTON =
  'h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer';

interface RunButtonsProps {
  mode: WorkspaceMode;
  busy: 'run' | 'submit' | null;
  onRun: () => void;
  onStop: () => void;
  onSubmit: () => void;
  className?: string;
}

/** Run is the everyday action; Submit appears only when there is a problem to solve. */
export const RunButtons: React.FC<RunButtonsProps> = ({ mode, busy, onRun, onStop, onSubmit, className = '' }) => {
  const base = 'h-10 md:h-9 flex-1 md:flex-none px-4 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer disabled:cursor-default disabled:opacity-60';
  const primary = 'bg-indigo-600 hover:bg-indigo-700 text-white';
  const secondary = 'border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800';
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {busy ? (
        <button type="button" onClick={onStop} className={`${base} ${secondary}`}>
          <Square className="w-3.5 h-3.5 fill-current" aria-hidden /> Stop
        </button>
      ) : (
        <button type="button" onClick={onRun} title="Run (Ctrl + Enter)" className={`${base} ${mode === 'free' ? primary : secondary}`}>
          <Play className="w-4 h-4 fill-current" aria-hidden /> Run
        </button>
      )}
      {mode === 'problem' && (
        <button type="button" onClick={onSubmit} disabled={busy !== null} title="Submit (Ctrl + Shift + Enter)" className={`${base} ${primary}`}>
          {busy === 'submit' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Send className="w-4 h-4" aria-hidden />}
          {busy === 'submit' ? 'Checking' : 'Submit'}
        </button>
      )}
    </div>
  );
};

/** Counts only while a problem is open. Remount it to start again. */
const ProblemTimer: React.FC = () => {
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(true);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  const text = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  return (
    <button
      type="button"
      onClick={() => setRunning(!running)}
      aria-label={`${running ? 'Pause' : 'Resume'} timer`}
      title={running ? 'Pause timer' : 'Resume timer'}
      className="hidden lg:inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm tabular-nums text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
    >
      {running ? <Timer className="w-4 h-4" aria-hidden /> : <Pause className="w-4 h-4" aria-hidden />}
      {text}
    </button>
  );
};

interface WorkspaceTopBarProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onBack?: () => void;
  mode: WorkspaceMode;
  onModeChange: (mode: WorkspaceMode) => void;
  challenges: Challenge[];
  problemIndex: number;
  solvedIds: Set<string>;
  onSelectProblem: (index: number) => void;
  onSearch: () => void;
  children: React.ReactNode;
}

export const WorkspaceTopBar: React.FC<WorkspaceTopBarProps> = ({
  isDark, onToggleTheme, onBack, mode, onModeChange, challenges, problemIndex, solvedIds, onSelectProblem, onSearch, children,
}) => {
  const [listOpen, setListOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const current = challenges[problemIndex];

  useEffect(() => {
    if (!listOpen) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !listRef.current?.contains(e.target as Node)) setListOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [listOpen]);

  const go = (step: number) => onSelectProblem((problemIndex + step + challenges.length) % challenges.length);

  return (
    <header className="relative z-30 shrink-0 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 md:py-1.5">
      {onBack && (
        <button type="button" onClick={onBack} aria-label="Back" title="Back" className={ICON_BUTTON}>
          <ArrowLeft className="w-5 h-5" aria-hidden />
        </button>
      )}
      <div role="group" aria-label="Practice type" className="flex md:hidden rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
        {([['problem', 'Problems'], ['free', 'Free coding']] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => onModeChange(id)}
            className={`h-8 rounded-md px-3 text-sm whitespace-nowrap cursor-pointer ${
              mode === id
                ? 'bg-white dark:bg-slate-950 font-medium text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'free' && <h1 className="hidden md:block text-sm font-semibold text-slate-900 dark:text-white">Free coding</h1>}
      {mode === 'problem' && current && (
        <div ref={listRef} className="order-last md:order-none w-full md:w-auto min-w-0 relative flex items-center gap-0.5">
          <button type="button" onClick={() => go(-1)} aria-label="Previous problem" className={ICON_BUTTON}>
            <ChevronLeft className="w-5 h-5" aria-hidden />
          </button>
          <button
            type="button"
            aria-expanded={listOpen}
            onClick={() => setListOpen(!listOpen)}
            className="h-9 min-w-0 flex-1 md:flex-none inline-flex items-center justify-center gap-2 rounded-lg px-2.5 text-sm font-medium text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <span className="truncate">{problemIndex + 1}. {current.title}</span>
            <ChevronDown className="w-4 h-4 shrink-0" aria-hidden />
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Next problem" className={ICON_BUTTON}>
            <ChevronRight className="w-5 h-5" aria-hidden />
          </button>
          {listOpen && (
            <ul className="absolute left-0 top-full mt-2 w-80 max-w-[calc(100vw-1.5rem)] max-h-96 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-lg">
              {challenges.map((c, i) => (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-current={i === problemIndex}
                    onClick={() => {
                      onSelectProblem(i);
                      setListOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 ${i === problemIndex ? 'bg-slate-100 dark:bg-slate-800' : ''}`}
                  >
                    <span className="w-4 shrink-0">
                      {solvedIds.has(c.id) && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-label="Solved" />}
                    </span>
                    <span className="flex-1 text-slate-900 dark:text-white">{i + 1}. {c.title}</span>
                    <span className={DIFFICULTY_STYLE[c.difficulty]}>{c.difficulty}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onSearch}
        className="hidden lg:flex mx-auto h-8 w-80 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-[13px] text-slate-600 dark:text-slate-400 hover:border-slate-400 dark:hover:border-slate-500 cursor-pointer"
      >
        <Search className="w-4 h-4" aria-hidden /> Search files and commands
        <kbd className="ml-auto font-sans text-xs">Ctrl P</kbd>
      </button>

      <div className="ml-auto lg:ml-0 flex items-center gap-1.5">
        {mode === 'problem' && current && <ProblemTimer key={current.id} />}
        <button type="button" onClick={onToggleTheme} aria-label={isDark ? 'Use light theme' : 'Use dark theme'} title={isDark ? 'Light theme' : 'Dark theme'} className={ICON_BUTTON}>
          {isDark ? <Sun className="w-5 h-5" aria-hidden /> : <Moon className="w-5 h-5" aria-hidden />}
        </button>
        {children}
      </div>
    </header>
  );
};
