import React, { useEffect, useState } from 'react';

interface Heading { el: HTMLElement; text: string; level: number }

/** Links to the headings of the lesson on screen, following the reader's position. */
export const LessonToc: React.FC<{ scroller: React.RefObject<HTMLElement | null>; lessonKey: string }> = ({ scroller, lessonKey }) => {
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const read = () => {
      const found = [...root.querySelectorAll<HTMLElement>('.markdown-content h1, .markdown-content h2')]
        .map((el) => ({ el, text: (el.textContent || '').trim(), level: Number(el.tagName[1]) }))
        .filter((h) => h.text.length > 1)
        // Some lessons repeat a heading on the next line; list it once.
        .filter((h, i, all) => i === 0 || h.text !== all[i - 1].text);
      setHeadings((prev) => (prev.length === found.length && prev.every((p, i) => p.el === found[i].el) ? prev : found));
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [scroller, lessonKey]);

  useEffect(() => {
    const root = scroller.current;
    if (!root || !headings.length) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const line = root.getBoundingClientRect().top + 120;
        let current = 0;
        headings.forEach((h, i) => { if (h.el.getBoundingClientRect().top <= line) current = i; });
        if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) current = headings.length - 1;
        setActive(current);
      });
    };
    onScroll();
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => { root.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, [scroller, headings]);

  if (headings.length < 3) return null;

  return (
    <nav aria-label="On this page" className="max-h-full overflow-y-auto py-10 pr-6 text-sm">
      <p className="mb-3 font-semibold text-slate-900 dark:text-white">On this page</p>
      <ul className="border-l border-slate-200 dark:border-slate-800">
        {headings.map((h, i) => (
          <li key={`${i}-${h.text}`}>
            <button
              type="button"
              onClick={() => {
                const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                h.el.style.scrollMarginTop = '24px';
                h.el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
              }}
              aria-current={i === active ? 'location' : undefined}
              className={`-ml-px block w-full cursor-pointer border-l-2 py-1.5 pl-4 text-left leading-snug ${
                i === active
                  ? 'border-indigo-600 font-medium text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {h.text}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
};
