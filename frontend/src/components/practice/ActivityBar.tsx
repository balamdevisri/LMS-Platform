import React from 'react';
import { Files, ListChecks, PanelBottom, Search } from 'lucide-react';
import type { WorkspaceMode } from './WorkspaceTopBar';

interface ActivityBarProps {
  mode: WorkspaceMode;
  sideOpen: boolean;
  resultOpen: boolean;
  onPick: (mode: WorkspaceMode) => void;
  onToggleResult: () => void;
  onSearch: () => void;
}

/** Left rail. Choosing the open section again hides its panel. */
export const ActivityBar: React.FC<ActivityBarProps> = ({ mode, sideOpen, resultOpen, onPick, onToggleResult, onSearch }) => {
  const item = (active: boolean) =>
    `relative w-full h-14 flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer transition-colors ${
      active
        ? 'text-indigo-700 dark:text-white before:absolute before:left-0 before:inset-y-2 before:w-0.5 before:rounded-full before:bg-indigo-600 dark:before:bg-indigo-400'
        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
    }`;
  return (
    <nav aria-label="Workspace" className="hidden md:flex w-16 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      {([['problem', 'Problems', ListChecks], ['free', 'Files', Files]] as const).map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          aria-pressed={mode === id}
          aria-expanded={mode === id ? sideOpen : undefined}
          title={mode === id ? `${sideOpen ? 'Hide' : 'Show'} panel (Ctrl + B)` : label}
          onClick={() => onPick(id)}
          className={item(mode === id)}
        >
          <Icon className="w-5 h-5" aria-hidden /> {label}
        </button>
      ))}
      <button type="button" title="Search files and commands (Ctrl + P)" onClick={onSearch} className={item(false)}>
        <Search className="w-5 h-5" aria-hidden /> Search
      </button>
      <button type="button" aria-pressed={resultOpen} title={`${resultOpen ? 'Hide' : 'Show'} results (Ctrl + J)`} onClick={onToggleResult} className={`${item(false)} mt-auto`}>
        <PanelBottom className="w-5 h-5" aria-hidden /> Results
      </button>
    </nav>
  );
};
