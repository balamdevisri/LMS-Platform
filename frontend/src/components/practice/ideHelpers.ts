import { useCallback, useEffect, useRef, useState } from 'react';
import { SUPPORTED_LANGUAGES } from '../../services/compiler/compilerService';

export interface WorkspaceFile {
  id: string;
  name: string;
  language: string;
  content: string;
  /** Code this file was opened with, when it came from a lesson. */
  origin?: string;
}

const EXTRA_EXTENSIONS: Record<string, string> = { cc: 'cpp', htm: 'html', jsx: 'react' };

const EXTENSION_TO_LANGUAGE: Record<string, string> = {
  ...Object.fromEntries(
    Object.values(SUPPORTED_LANGUAGES).map((l) => [l.file.split('.').pop() || l.key, l.key])
  ),
  js: 'javascript',
  ...EXTRA_EXTENSIONS,
};

export const languageFromName = (name: string, fallback: string): string =>
  (name.includes('.') && EXTENSION_TO_LANGUAGE[name.split('.').pop()!.toLowerCase()]) || fallback;

export const extensionFor = (language: string): string =>
  SUPPORTED_LANGUAGES[language]?.file.split('.').pop() || 'txt';

const MONACO_NAMES: Record<string, string> = { bash: 'shell', react: 'javascript', assembly: 'plaintext' };
export const monacoLanguage = (language: string): string => MONACO_NAMES[language] || language;

/** First line number mentioned in an error message. */
export function errorLine(message: string): number | null {
  for (const pattern of [/line (\d+)/i, /\.\w+:(\d+)/, /:(\d+):\d+/]) {
    const n = Number(message.match(pattern)?.[1]);
    if (n > 0) return n;
  }
  return null;
}

export const runTime = (ms: number): string =>
  ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;

const HINTS: [RegExp, string][] = [
  [/eoferror|eof when reading|nosuchelementexception/i, 'Your code asked for more input than it was given. Add the values in the Input tab, one per line.'],
  [/time limit|took too long|timed out/i, 'The code did not finish in time. Look for a loop that never ends.'],
  [/indentationerror|unexpected indent|taberror/i, 'Check the spaces at the start of this line. Lines in the same block need the same indentation.'],
  [/nameerror|is not defined|cannot find symbol|was not declared|undeclared/i, 'A name is used before it exists, or it is spelled differently somewhere.'],
  [/zerodivision|division by zero|\/ by zero/i, 'Something is divided by zero. Check the value before dividing.'],
  [/indexerror|out of (range|bounds)|outofbounds/i, 'That position does not exist in the list. Positions start at 0.'],
  [/typeerror|incompatible types|cannot convert/i, 'Two values of different types are used together. Convert one of them first.'],
  [/syntaxerror|expected|unexpected token|unterminated/i, 'Look for a missing bracket, quote, colon or semicolon on this line or the one above.'],
];

export const errorHint = (message: string): string | null =>
  HINTS.find(([pattern]) => pattern.test(message))?.[1] ?? null;

/** Labels for the values a program will ask for, so the student can prepare them. */
export function inputPrompts(code: string): string[] {
  const prompts: string[] = [];
  for (const raw of code.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const python = [...line.matchAll(/\binput\s*\(\s*(?:(['"])(.*?)\1)?\s*\)/g)];
    for (const m of python) prompts.push(m[2]?.trim().replace(/[:?]+$/, '') || `Value ${prompts.length + 1}`);
    if (!python.length && /scanf\s*\(|cin\s*>>|readline\s*\(|\.next(Int|Line|Double|Long)?\s*\(\s*\)/i.test(line)) {
      prompts.push(`Value ${prompts.length + 1}`);
    }
  }
  return prompts;
}

/** State that is remembered in this browser. */
export function useStored<T>(key: string, initial: T, isValid: (value: any) => boolean = () => true) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return initial;
      let parsed: any = raw;
      // Plain text values were stored without JSON quotes.
      if (typeof initial !== 'string') parsed = JSON.parse(raw);
      return isValid(parsed) ? parsed : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch {
      // Storage is full or blocked; the editor still works for this visit.
    }
  }, [key, value]);
  return [value, setValue] as const;
}

/** Drag or arrow keys to change a panel size. */
export function useResize(
  size: number,
  setSize: (n: number) => void,
  { min, max, axis, invert = false, preview }: {
    min: number;
    max: number;
    axis: 'x' | 'y';
    invert?: boolean;
    /** Called while dragging. The size is stored once, when the drag ends. */
    preview: (n: number) => void;
  }
) {
  const start = useRef<{ at: number; size: number; now: number } | null>(null);
  const clamp = useCallback((n: number) => Math.min(max, Math.max(min, Math.round(n))), [min, max]);
  const sign = invert ? -1 : 1;
  const end = () => {
    if (start.current) setSize(start.current.now);
    start.current = null;
  };
  return {
    role: 'separator',
    tabIndex: 0,
    'aria-orientation': (axis === 'x' ? 'vertical' : 'horizontal') as 'vertical' | 'horizontal',
    'aria-valuenow': size,
    'aria-valuemin': min,
    'aria-valuemax': max,
    onPointerDown: (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();
      start.current = { at: axis === 'x' ? e.clientX : e.clientY, size, now: size };
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!start.current) return;
      start.current.now = clamp(start.current.size + sign * ((axis === 'x' ? e.clientX : e.clientY) - start.current.at));
      preview(start.current.now);
    },
    onPointerUp: end,
    onPointerCancel: end,
    onKeyDown: (e: React.KeyboardEvent) => {
      const grow = axis === 'x' ? 'ArrowRight' : 'ArrowDown';
      const shrink = axis === 'x' ? 'ArrowLeft' : 'ArrowUp';
      if (e.key !== grow && e.key !== shrink) return;
      e.preventDefault();
      setSize(clamp(size + sign * (e.key === grow ? 24 : -24)));
    },
  };
}
