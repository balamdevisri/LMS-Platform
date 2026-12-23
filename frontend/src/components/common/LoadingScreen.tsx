import React, { useEffect, useMemo } from 'react';

/**
 * In-app loading screen: KaizenQ logo assembles from small patches
 * (styles live inline in index.html so the first paint matches exactly).
 * 10x7 tiles of the real logo fly in staggered, assemble, then glow/shine.
 */
const PARTICLES: Array<[number, number, number]> = [
  [-260, -120, 0.1], [-210, 90, 0.23], [-150, -170, 0.64], [240, -140, 0.77],
  [280, 70, 1.24], [180, 170, 1.37], [-300, 10, 1.15], [310, -30, 1.25],
  [-110, 200, 1.45], [120, -210, 1.55], [-240, -60, 0.37], [220, 130, 0.97],
];

const COLS = 10;
const ROWS = 7;

export const LoadingScreen: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  useEffect(() => {
    if (!onComplete) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(onComplete, reduced ? 250 : 2800);
    return () => clearTimeout(t);
  }, [onComplete]);

  const patches = useMemo(() => {
    const out: React.CSSProperties[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const dist = Math.sqrt((c - (COLS - 1) / 2) ** 2 + ((r - (ROWS - 1) / 2) * 1.4) ** 2);
        out.push({
          left: `${c * 10}%`,
          top: `${(r * 100) / ROWS}%`,
          width: '10.4%',
          height: `${100 / ROWS + 0.6}%`,
          backgroundSize: '1000% 700%',
          backgroundPosition: `${(c * 100) / (COLS - 1)}% ${(r * 100) / (ROWS - 1)}%`,
          '--d': `${(0.08 + dist * 0.13 + ((i * 37) % 10) * 0.018).toFixed(3)}s`,
          '--dx': `${(((i * 53) % 121) - 60) * 1.6}px`,
          '--dy': `${(((i * 29) % 101) - 50) * 1.7}px`,
          '--rz': `${((i * 41) % 71) - 35}deg`,
        } as React.CSSProperties);
      }
    }
    return out;
  }, []);

  return (
    <div id="kq-splash" style={{ position: 'fixed' }} role="status" aria-busy="true" aria-label="Loading KaizenQ">
      <div className="kq-splash-stage">
        <span className="kq-bloom" />
        <div className="kq-logo-real" aria-hidden="true">
          <span className="kq-particles">
            {PARTICLES.map(([x, y, d], i) => (
              <i key={i} style={{ '--x': `${x}px`, '--y': `${y}px`, '--d': `${d}s` } as React.CSSProperties} />
            ))}
          </span>
          <span className="kq-patches">
            {patches.map((style, i) => (
              <span key={i} className="kq-patch" style={style} />
            ))}
          </span>
          <img className="kq-logo-final" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-logo-reflect" src="/brand/kaizenq-logo.webp" alt="" />
          <span className="kq-flare" />
          <span className="kq-logo-shine" />
        </div>
        <div className="kq-splash-word">
          {'Kaizen'.split('').map((c, i) => (
            <span key={i} style={{ '--i': i } as React.CSSProperties}>{c}</span>
          ))}
          <span style={{ '--i': 6 } as React.CSSProperties}><b>Q</b></span>
        </div>
      </div>
    </div>
  );
};

export default LoadingScreen;
