import React, { useEffect, useRef, useState } from 'react';

type Letter = {
  ch: string;
  /** Where the letter floats before it docks: right (vw), down (em), spin (deg). */
  x: number;
  y: number;
  r: number;
  from: string;
  to: string;
};

// Colours run from the logo's deep blue to its cyan.
const LETTERS: Letter[] = [
  { ch: 'K', x: -12, y: -1.5, r: -70, from: '#1d4ed8', to: '#2563eb' },
  { ch: 'A', x: -4, y: -2.3, r: 55, from: '#2563eb', to: '#2f6ff0' },
  { ch: 'I', x: 9, y: -1.2, r: -110, from: '#2f6ff0', to: '#2b7cf3' },
  { ch: 'Z', x: -7, y: -2.0, r: 80, from: '#2b7cf3', to: '#1f93f5' },
  { ch: 'E', x: 8, y: -2.5, r: -60, from: '#1f93f5', to: '#0ea5e9' },
  { ch: 'N', x: 5, y: -1.4, r: 75, from: '#0ea5e9', to: '#14b8ea' },
  { ch: 'Q', x: 12, y: -2.1, r: 140, from: '#14b8ea', to: '#22d3ee' },
];

/**
 * Giant KAIZENQ at the foot of the page. The first time it scrolls into view the
 * letters fly in one by one and lock with a flash, matching the loading logo.
 */
export const FooterWordmark: React.FC = () => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [built, setBuilt] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setBuilt(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setBuilt(true);
        observer.disconnect();
      },
      { threshold: 0.5 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} role="img" aria-label="KaizenQ" className={`kqw ${built ? 'kqw-in' : ''}`}>
      <span aria-hidden="true" className="kqw-word">
        {LETTERS.map((l, i) => (
          <span key={l.ch} className="kqw-slot">
            <span
              className="kqw-letter"
              data-ch={l.ch}
              style={
                {
                  '--x': `${l.x}vw`,
                  '--y': `${l.y}em`,
                  '--r': `${l.r}deg`,
                  '--i': i,
                  '--from': l.from,
                  '--to': l.to,
                } as React.CSSProperties
              }
            >
              {l.ch}
            </span>
          </span>
        ))}
        <span className="kqw-wave" />
      </span>
      <style>{`
        .kqw{position:relative;display:flex;justify-content:center;align-items:flex-end;padding:clamp(48px,7vw,110px) 0 clamp(18px,2.4vw,38px);user-select:none;-webkit-user-select:none}
        .kqw-word{position:relative;display:flex;white-space:nowrap;font-size:clamp(3.4rem,15.5vw,17rem);font-weight:900;line-height:1;letter-spacing:-.02em}
        .kqw-slot{display:block}
        .kqw-letter{padding-bottom:.14em;margin-bottom:-.14em;--d:calc(.45s + var(--i)*.17s);position:relative;display:block;pointer-events:none;color:transparent;background:linear-gradient(100deg,var(--from),var(--to));-webkit-background-clip:text;background-clip:text;opacity:0;transition:translate .35s cubic-bezier(.2,.8,.2,1),filter .35s}
        .kqw-letter::after{content:attr(data-ch);position:absolute;inset:0;padding-bottom:.14em;color:transparent;background:linear-gradient(105deg,transparent 42%,rgba(255,255,255,.85) 50%,transparent 58%) 130% 0/320% 100% no-repeat;-webkit-background-clip:text;background-clip:text}
        .kqw-in .kqw-letter{opacity:1;animation:kqwAppear .4s calc(var(--i)*.03s) ease-out both,kqwDock .55s var(--d) cubic-bezier(.72,0,.18,1) both,kqwLock .45s calc(var(--d) + .46s) ease-out}
        .kqw-in .kqw-letter::after{animation:kqwShine 9s calc(2.3s + var(--i)*.1s) linear infinite}
        .kqw-slot:hover .kqw-letter{translate:0 -.06em;filter:brightness(1.35) drop-shadow(0 0 .09em rgba(56,189,248,.6))}
        .kqw-wave{position:absolute;right:.36em;top:.5em;width:1em;height:1em;margin:-.5em -.5em 0 0;border-radius:50%;border:2px solid #38bdf8;box-shadow:0 0 24px rgba(14,165,233,.8);opacity:0;pointer-events:none}
        .kqw-in .kqw-wave{animation:kqwWave .8s 1.95s cubic-bezier(.1,.7,.3,1) both}
        @keyframes kqwAppear{from{opacity:0}to{opacity:1}}
        @keyframes kqwDock{from{transform:translate(var(--x),var(--y)) rotate(var(--r)) scale(.38)}to{transform:none}}
        @keyframes kqwLock{from{filter:brightness(2.4)}to{filter:brightness(1)}}
        @keyframes kqwShine{0%{background-position:130% 0}12%,100%{background-position:-30% 0}}
        @keyframes kqwWave{from{opacity:0;transform:scale(.6)}15%{opacity:.9}to{opacity:0;transform:scale(3)}}
        @media (prefers-reduced-motion:reduce){.kqw .kqw-letter{opacity:1;animation:none;transition:none}.kqw .kqw-letter::after,.kqw .kqw-wave{animation:none}}
      `}</style>
    </div>
  );
};
