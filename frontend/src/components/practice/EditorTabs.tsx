import React, { useEffect, useRef } from 'react';
import { Plus, X } from 'lucide-react';
import { LanguageLogo } from './LanguageLogo';

export interface EditorTab {
  id: string;
  name: string;
  language: string;
  closable: boolean;
}

interface EditorTabsProps {
  tabs: EditorTab[];
  activeId: string;
  onOpen: (id: string) => void;
  onClose: (id: string) => void;
  onNew?: () => void;
}

/** Open files. Middle click closes, like in a desktop editor. */
export const EditorTabs: React.FC<EditorTabsProps> = ({ tabs, activeId, onOpen, onClose, onNew }) => {
  const activeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeId]);
  return (
    <div role="group" aria-label="Open files" className="flex h-full min-w-0 flex-1 overflow-x-auto no-scrollbar">
      {tabs.map((t) => {
        const active = t.id === activeId;
        return (
          <div
            key={t.id}
            ref={active ? activeRef : undefined}
            onAuxClick={(e) => e.button === 1 && t.closable && onClose(t.id)}
            className={`group relative flex shrink-0 items-center border-r border-slate-200 dark:border-slate-800 ${
              active
                ? 'bg-white dark:bg-[#0d1426] text-slate-900 dark:text-white before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-indigo-600 dark:before:bg-indigo-400'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <button type="button" aria-current={active || undefined} onClick={() => onOpen(t.id)} className={`flex h-full items-center gap-2 pl-3 text-[13px] cursor-pointer ${t.closable ? 'pr-1' : 'pr-4'}`}>
              <LanguageLogo langKey={t.language} />
              <span className="max-w-40 truncate">{t.name}</span>
            </button>
            {t.closable && (
              <button
                type="button"
                aria-label={`Close ${t.name}`}
                onClick={() => onClose(t.id)}
                className={`mr-1.5 rounded p-1 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 focus-visible:opacity-100 ${active ? '' : 'md:opacity-0 group-hover:opacity-100'}`}
              >
                <X className="w-3.5 h-3.5" aria-hidden />
              </button>
            )}
          </div>
        );
      })}
      {onNew && (
        <button type="button" onClick={onNew} aria-label="New file" title="New file" className="shrink-0 px-3 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
          <Plus className="w-4 h-4" aria-hidden />
        </button>
      )}
    </div>
  );
};
