import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';

export interface Command {
  id: string;
  label: string;
  group: string;
  keys?: string;
  run: () => void;
}

/** Ctrl + P: find a file, a problem or an action by typing part of its name. */
export const CommandPalette: React.FC<{ commands: Command[]; onClose: () => void }> = ({ commands, onClose }) => {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const openedFrom = useRef(document.activeElement as HTMLElement | null);

  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return commands.filter((c) => words.every((w) => `${c.group} ${c.label}`.toLowerCase().includes(w)));
  }, [commands, query]);
  const selected = Math.min(index, Math.max(0, found.length - 1));

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selected, query]);

  const close = () => {
    onClose();
    openedFrom.current?.focus?.();
  };
  const choose = (command?: Command) => {
    if (!command) return;
    close();
    command.run();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-slate-950/40 px-3 pt-[10vh]" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div role="dialog" aria-modal="true" aria-label="Search files and commands" className="h-fit w-full max-w-xl overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4">
          <Search className="w-4 h-4 shrink-0 text-slate-500" aria-hidden />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="kq-ide-commands"
            aria-activedescendant={found[selected] && `kq-cmd-${found[selected].id}`}
            aria-label="Search files and commands"
            placeholder="Search files, problems and commands"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') close();
              else if (e.key === 'Enter') choose(found[selected]);
              else if (e.key === 'ArrowDown') setIndex(found.length ? (selected + 1) % found.length : 0);
              else if (e.key === 'ArrowUp') setIndex(found.length ? (selected - 1 + found.length) % found.length : 0);
              else if (e.key !== 'Tab') return;
              e.preventDefault();
            }}
            className="h-12 w-full bg-transparent text-[15px] text-slate-900 dark:text-white outline-none placeholder:text-slate-500"
          />
        </div>
        <ul ref={listRef} id="kq-ide-commands" role="listbox" aria-label="Results" className="max-h-80 overflow-y-auto p-1.5">
          {found.map((c, i) => (
            <li
              key={c.id}
              id={`kq-cmd-${c.id}`}
              role="option"
              aria-selected={i === selected}
              onMouseMove={() => i !== selected && setIndex(i)}
              onClick={() => choose(c)}
              className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ${i === selected ? 'bg-indigo-50 dark:bg-slate-800' : ''}`}
            >
              <span className="min-w-0 flex-1 truncate text-slate-900 dark:text-white">{c.label}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">{c.keys || c.group}</span>
            </li>
          ))}
          {found.length === 0 && <li className="px-3 py-4 text-sm text-slate-600 dark:text-slate-400">Nothing matches “{query}”.</li>}
        </ul>
      </div>
    </div>
  );
};
