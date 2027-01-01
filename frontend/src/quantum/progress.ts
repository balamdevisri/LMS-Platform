import { useSyncExternalStore } from 'react';

export type LabProgress = { lessons: string[]; challenges: string[]; topics: string[] };

const KEY = 'kq_quantum_progress_v1';
const EMPTY: LabProgress = { lessons: [], challenges: [], topics: [] };
const listeners = new Set<() => void>();
let cache: LabProgress | null = null;

function read(): LabProgress {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<LabProgress>;
    const list = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    cache = { lessons: list(raw.lessons), challenges: list(raw.challenges), topics: list(raw.topics) };
  } catch {
    cache = EMPTY;
  }
  return cache;
}

/** Remember in this browser that the student finished something. */
export function markDone(kind: keyof LabProgress, id: string): void {
  const now = read();
  if (now[kind].includes(id)) return;
  cache = { ...now, [kind]: [...now[kind], id] };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Private mode or full storage: progress still counts until the tab closes.
  }
  listeners.forEach((fn) => fn());
}

export const useLabProgress = (): LabProgress =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read,
    () => EMPTY
  );
