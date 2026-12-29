import React, { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';

/** Select words in the lesson and ask the tutor about exactly those words. */
export const AskAboutSelection: React.FC<{ scroller: React.RefObject<HTMLElement | null>; onAsk: (text: string) => void }> = ({ scroller, onAsk }) => {
  const [picked, setPicked] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    let timer = 0;
    const read = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const selection = window.getSelection();
        const text = selection?.toString().replace(/\s+/g, ' ').trim() || '';
        const node = selection?.rangeCount ? selection.getRangeAt(0).commonAncestorContainer : null;
        const el = node instanceof Element ? node : node?.parentElement;
        if (text.length < 3 || text.length > 700 || !el?.closest('.markdown-content') || !root.contains(el)) {
          setPicked(null);
          return;
        }
        const box = selection!.getRangeAt(0).getBoundingClientRect();
        setPicked({
          text,
          x: Math.min(Math.max(box.left + box.width / 2, 80), window.innerWidth - 80),
          // Below the words: phones show their own copy menu above them.
          y: Math.min(box.bottom + 10, window.innerHeight - 60),
        });
      }, 180);
    };
    const hide = () => setPicked(null);
    document.addEventListener('selectionchange', read);
    root.addEventListener('scroll', hide, { passive: true });
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', read);
      root.removeEventListener('scroll', hide);
    };
  }, [scroller]);

  if (!picked) return null;
  return (
    <button
      type="button"
      // Keep the selection until the click has been handled.
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => { onAsk(picked.text); setPicked(null); window.getSelection()?.removeAllRanges(); }}
      style={{ left: picked.x, top: picked.y }}
      className="fixed z-50 inline-flex -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-xl hover:bg-indigo-700 dark:bg-white dark:text-slate-900 dark:hover:bg-indigo-200"
    >
      <MessageCircle className="h-4 w-4" />
      Ask tutor
    </button>
  );
};
