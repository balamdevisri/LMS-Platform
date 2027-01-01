import { useLayoutEffect, useSyncExternalStore } from 'react';

export type LabProgress = { lessons: string[]; challenges: string[]; topics: string[] };

const KEY = 'kq_quantum_progress_v1';
const EMPTY: LabProgress = { lessons: [], challenges: [], topics: [] };
const listeners = new Set<() => void>();
let cache: LabProgress | null = null;
/** null until we know who is signed in; '' is a guest. */
let owner: string | null = null;
let pending: [keyof LabProgress, string][] = [];

/** Students often share a computer, so each account has its own progress. */
const key = () => (owner ? `${KEY}:${owner}` : KEY);

function read(): LabProgress {
  if (owner === null) return EMPTY;
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(key()) || '{}') as Partial<LabProgress>;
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
  if (owner === null) {
    // Sign-in is still loading: keep it for whoever this turns out to be.
    pending.push([kind, id]);
    return;
  }
  const now = read();
  if (now[kind].includes(id)) return;
  cache = { ...now, [kind]: [...now[kind], id] };
  try {
    localStorage.setItem(key(), JSON.stringify(cache));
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

/** Call on pages that show or record progress. No uid, once loaded, means a guest. */
export function useProgressOwner(uid: string | null | undefined, loading: boolean): void {
  useLayoutEffect(() => {
    if ((loading && !uid) || owner === (uid ?? '')) return;
    owner = uid ?? '';
    cache = null;
    const waiting = pending;
    pending = [];
    waiting.forEach(([kind, id]) => markDone(kind, id));
    listeners.forEach((fn) => fn());
  }, [uid, loading]);
}
