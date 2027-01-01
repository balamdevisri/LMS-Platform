import type { Monaco } from '@monaco-editor/react';

/** Colours and language settings, applied once before the first editor opens. */
export function prepareMonaco(monaco: Monaco) {
  monaco.editor.defineTheme('kaizenq-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '7C8BA5', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'C4A1FF' },
      { token: 'string', foreground: '9BE2A8' },
      { token: 'number', foreground: 'FFB86B' },
      { token: 'type', foreground: '7FDBFF' },
      { token: 'tag', foreground: 'FF8FA3' },
      { token: 'attribute.name', foreground: 'FFD479' },
      { token: 'delimiter', foreground: 'A9B7D0' },
    ],
    colors: {
      'editor.background': '#0d1426',
      'editor.foreground': '#dbe4f5',
      'editorGutter.background': '#0d1426',
      'editor.lineHighlightBackground': '#16203a',
      'editor.lineHighlightBorder': '#00000000',
      'editorLineNumber.foreground': '#5b6a88',
      'editorLineNumber.activeForeground': '#dbe4f5',
      'editorCursor.foreground': '#a5b4fc',
      'editor.selectionBackground': '#3b4a8066',
      'editorIndentGuide.background1': '#1c2743',
      'editorWidget.background': '#111a30',
      'editorWidget.border': '#2a3757',
      'editorSuggestWidget.selectedBackground': '#25345c',
    },
  });
  monaco.editor.defineTheme('kaizenq-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '64748B', fontStyle: 'italic' },
      { token: 'keyword', foreground: '6D28D9' },
      { token: 'string', foreground: '15803D' },
      { token: 'number', foreground: 'B45309' },
    ],
    colors: {
      'editor.lineHighlightBackground': '#f1f5f9',
      'editor.lineHighlightBorder': '#00000000',
      'editorLineNumber.foreground': '#7b8aa3',
      'editorLineNumber.activeForeground': '#0f172a',
    },
  });

  // Each file here is a program of its own. Without this, two open files that
  // both declare `total` are reported as an error.
  const ts = monaco.languages.typescript;
  for (const defaults of [ts?.javascriptDefaults, ts?.typescriptDefaults]) {
    defaults?.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false });
    defaults?.setCompilerOptions({ ...defaults.getCompilerOptions(), jsx: ts.JsxEmit.React, allowNonTsExtensions: true });
  }

  // The web font can arrive after the editor measured its letters; without
  // this the cursor sits beside the wrong letter.
  void document.fonts?.ready.then(() => monaco.editor.remeasureFonts());
}
