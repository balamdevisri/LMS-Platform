import React, { useEffect, useState } from 'react';
import type { Monaco } from '@monaco-editor/react';
import { CircleX, TriangleAlert } from 'lucide-react';

interface StatusBarProps {
  editor: any;
  monaco: Monaco | null;
  language: string;
  note: string;
}

/** Listens to the editor itself, so moving the cursor never re-renders the workspace. */
export const StatusBar: React.FC<StatusBarProps> = ({ editor, monaco, language, note }) => {
  const [cursor, setCursor] = useState({ line: 1, column: 1, selected: 0 });
  const [issues, setIssues] = useState({ errors: 0, warnings: 0 });

  useEffect(() => {
    if (!editor || !monaco) return;
    const readCursor = () => {
      const selection = editor.getSelection();
      const model = editor.getModel();
      if (!selection || !model) return;
      setCursor({
        line: selection.positionLineNumber,
        column: selection.positionColumn,
        selected: selection.isEmpty() ? 0 : model.getValueLengthInRange(selection),
      });
    };
    const readIssues = () => {
      const model = editor.getModel();
      if (!model) return;
      const markers = monaco.editor.getModelMarkers({ resource: model.uri });
      const errors = markers.filter((m: any) => m.severity === monaco.MarkerSeverity.Error).length;
      const warnings = markers.filter((m: any) => m.severity === monaco.MarkerSeverity.Warning).length;
      setIssues((old) => (old.errors === errors && old.warnings === warnings ? old : { errors, warnings }));
    };
    readCursor();
    readIssues();
    const listeners = [
      editor.onDidChangeCursorSelection(readCursor),
      editor.onDidChangeModel(() => {
        readCursor();
        readIssues();
      }),
      monaco.editor.onDidChangeMarkers(readIssues),
    ];
    return () => listeners.forEach((l) => l.dispose());
  }, [editor, monaco]);

  return (
    <footer className="hidden md:flex h-7 shrink-0 items-center gap-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-600 dark:text-slate-400">
      <button
        type="button"
        disabled={!issues.errors && !issues.warnings}
        title={issues.errors || issues.warnings ? 'Go to the next issue (F8)' : 'No issues found'}
        aria-label={`${issues.errors} errors, ${issues.warnings} warnings`}
        onClick={() => {
          editor?.focus();
          editor?.getAction('editor.action.marker.next')?.run();
        }}
        className="inline-flex h-full items-center gap-1.5 tabular-nums enabled:cursor-pointer enabled:hover:text-slate-900 dark:enabled:hover:text-white"
      >
        <CircleX className={`w-3.5 h-3.5 ${issues.errors ? 'text-rose-600 dark:text-rose-400' : ''}`} aria-hidden /> {issues.errors}
        <TriangleAlert className={`ml-1 w-3.5 h-3.5 ${issues.warnings ? 'text-amber-600 dark:text-amber-400' : ''}`} aria-hidden /> {issues.warnings}
      </button>
      <span className="truncate">{note}</span>
      <span className="ml-auto whitespace-nowrap tabular-nums">
        Ln {cursor.line}, Col {cursor.column}
        {cursor.selected > 0 && ` (${cursor.selected} selected)`}
      </span>
      <span className="whitespace-nowrap">{language}</span>
    </footer>
  );
};
