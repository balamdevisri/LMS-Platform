import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, MessageCircle, X } from 'lucide-react';
import type { TutorPageContext, TutorSuggestion } from '@/services/tutorSuggestions';

interface TutorLauncherProps {
  context: TutorPageContext;
  onOpen: () => void;
  onAsk: (suggestion: TutorSuggestion) => void;
  className?: string;
}

const HINT_DELAY = 8000;
const HINT_TIME = 9000;

/**
 * Tutor button. Hovering or focusing it lists questions that fit the page; once
 * per kind of page it also offers the best one by itself, then goes away.
 */
export const TutorLauncher: React.FC<TutorLauncherProps> = ({ context, onOpen, onAsk, className = '' }) => {
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const best = context.suggestions[0];

  useEffect(() => {
    setHint(false);
    const kind = `kq_tutor_hint_${context.key.split(':')[0]}`;
    try { if (sessionStorage.getItem(kind)) return; } catch { return; }
    let hide: number | undefined;
    const show = window.setTimeout(() => {
      try { sessionStorage.setItem(kind, '1'); } catch { /* shown again next time */ }
      setHint(true);
      hide = window.setTimeout(() => setHint(false), HINT_TIME);
    }, HINT_DELAY);
    return () => { window.clearTimeout(show); window.clearTimeout(hide); };
  }, [context.key]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const show = () => { window.clearTimeout(closeTimer.current); setHint(false); setOpen(true); };
  // A short grace period, so the pointer can travel from the button to the list.
  const hideSoon = () => { closeTimer.current = window.setTimeout(() => setOpen(false), 220); };

  return (
    <div
      className={`fixed right-4 z-40 flex flex-col items-end gap-3 sm:right-6 ${className}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') hideSoon(); }}
      onFocus={(e) => { if (e.target.matches(':focus-visible')) show(); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) hideSoon(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
    >
      {open && (
        <div className="w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-zinc-200 bg-white p-2 shadow-2xl motion-safe:animate-[kq-tutor-in_.18s_ease-out] dark:border-zinc-700 dark:bg-zinc-900">
          <p className="truncate px-3 pb-1 pt-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">{context.label}</p>
          {context.suggestions.slice(0, 4).map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => { setOpen(false); onAsk(s); }}
              className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-zinc-800 hover:bg-indigo-50 hover:text-indigo-800 dark:text-zinc-100 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-200"
            >
              {s.label}
              <ArrowUp className="h-4 w-4 shrink-0 rotate-45 text-zinc-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-300" />
            </button>
          ))}
        </div>
      )}
      {hint && !open && best && (
        <div className="flex max-w-[calc(100vw-2rem)] items-center rounded-full border border-zinc-200 bg-white pl-4 shadow-xl motion-safe:animate-[kq-tutor-in_.25s_ease-out] dark:border-zinc-700 dark:bg-zinc-900">
          <button type="button" onClick={() => { setHint(false); onAsk(best); }} className="min-w-0 cursor-pointer truncate py-2.5 text-sm font-medium text-zinc-800 hover:text-indigo-700 dark:text-zinc-100 dark:hover:text-indigo-300">
            {best.label}
          </button>
          <button type="button" onClick={() => setHint(false)} aria-label="Hide suggestion" className="shrink-0 cursor-pointer p-2.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => { setOpen(false); setHint(false); onOpen(); }}
        className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-indigo-600 px-3.5 sm:px-4 text-sm font-semibold text-white shadow-lg shadow-indigo-900/25 transition-colors hover:bg-indigo-700"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="max-sm:sr-only">Ask tutor</span>
      </button>
      <style>{'@keyframes kq-tutor-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}'}</style>
    </div>
  );
};
