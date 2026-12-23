import React, { useEffect } from 'react';

/**
 * In-app loading screen: cinematic KaizenQ logo build
 * (styles live inline in index.html so the first paint matches exactly).
 * Circuit nodes -> Q ring -> K -> arrow -> tail -> full logo + flare.
 */
const PARTICLES: Array<[number, number, number]> = [
  [-260, -120, 0.15], [-210, 90, 0.35], [-150, -170, 0.95], [240, -140, 1.15],
  [280, 70, 1.85], [180, 170, 2.05], [-300, 10, 2.65], [310, -30, 2.8],
  [-110, 200, 3.1], [120, -210, 3.25], [-240, -60, 0.55], [220, 130, 1.45],
];

export const LoadingScreen: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  useEffect(() => {
    if (!onComplete) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(onComplete, reduced ? 250 : 2950);
    return () => clearTimeout(t);
  }, [onComplete]);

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
          <img className="kq-piece kq-p-circuit" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-edge kq-e-circuit" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-piece kq-p-ring" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-edge kq-e-ring" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-piece kq-p-k" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-edge kq-e-k" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-piece kq-p-arrow" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-edge kq-e-arrow" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-piece kq-p-tail" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-edge kq-e-tail" src="/brand/kaizenq-logo.webp" alt="" />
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
