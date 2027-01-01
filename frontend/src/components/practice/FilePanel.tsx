import React, { useState } from 'react';
import { Copy, Download, FilePlus2, Pencil, Trash2 } from 'lucide-react';
import { LanguageLogo } from './LanguageLogo';
import type { WorkspaceFile } from './ideHelpers';

interface FilePanelProps {
  files: WorkspaceFile[];
  activeId: string;
  scratchLanguage: string;
  onOpen: (id: string) => void;
  onCreate: (name: string) => void;
  onRename: (id: string, name: string) => void;
  onDuplicate: (id: string) => void;
  onDownload: (id: string) => void;
  onDelete: (id: string) => void;
}

const NameForm: React.FC<{ initial: string; label: string; onDone: (name: string | null) => void }> = ({ initial, label, onDone }) => {
  const [name, setName] = useState(initial);
  return (
    <form
      className="px-2 py-1"
      onSubmit={(e) => {
        e.preventDefault();
        onDone(name.trim() || null);
      }}
    >
      <input
        autoFocus
        aria-label={label}
        placeholder="main.py"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => onDone(name.trim() || null)}
        onKeyDown={(e) => e.key === 'Escape' && onDone(null)}
        className="w-full rounded-lg border border-indigo-500 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm text-slate-900 dark:text-white outline-none"
      />
    </form>
  );
};

/** The student's own files in free coding. The scratch file is always there. */
export const FilePanel: React.FC<FilePanelProps> = (p) => {
  const [naming, setNaming] = useState<string | null>(null);
  const row = (active: boolean) =>
    `w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm cursor-pointer ${
      active
        ? 'bg-indigo-50 dark:bg-indigo-950/60 font-medium text-indigo-900 dark:text-indigo-200'
        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
    }`;
  const active = p.files.find((f) => f.id === p.activeId);

  return (
    <section aria-label="Files" className="h-full flex flex-col bg-white dark:bg-slate-900">
      <div className="h-10 shrink-0 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <h2 className="text-sm font-medium text-slate-900 dark:text-white">My files</h2>
        <button type="button" onClick={() => setNaming('new')} className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer">
          <FilePlus2 className="w-4 h-4" aria-hidden /> New file
        </button>
      </div>
      <ul className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {naming === 'new' && (
          <li>
            <NameForm initial="" label="New file name" onDone={(name) => { setNaming(null); if (name) p.onCreate(name); }} />
          </li>
        )}
        <li>
          <button type="button" aria-current={!active} onClick={() => p.onOpen('')} className={row(!active)}>
            <LanguageLogo langKey={p.scratchLanguage} /> Scratch
          </button>
        </li>
        {p.files.map((f) => (
          <li key={f.id}>
            {naming === f.id ? (
              <NameForm initial={f.name} label="File name" onDone={(name) => { setNaming(null); if (name) p.onRename(f.id, name); }} />
            ) : (
              <button type="button" aria-current={f === active} onClick={() => p.onOpen(f.id)} className={row(f === active)}>
                <LanguageLogo langKey={f.language} />
                <span className="truncate">{f.name}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      {active && (
        <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 p-2 grid grid-cols-2 gap-1">
          {([
            ['Rename', Pencil, () => setNaming(active.id)],
            ['Duplicate', Copy, () => p.onDuplicate(active.id)],
            ['Download', Download, () => p.onDownload(active.id)],
            ['Delete', Trash2, () => p.onDelete(active.id)],
          ] as const).map(([label, Icon, action]) => (
            <button key={label} type="button" onClick={action} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <Icon className="w-4 h-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
