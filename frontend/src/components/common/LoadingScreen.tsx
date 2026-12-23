import React, { useEffect } from 'react';

/**
 * In-app loading screen reusing the splash/hero orbital logo animation
 * (styles live inline in index.html so the first paint matches exactly).
 */
export const LoadingScreen: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  useEffect(() => {
    if (!onComplete) return;
    const t = setTimeout(onComplete, 1050);
    return () => clearTimeout(t);
  }, [onComplete]);

  const sparks: Array<[number, number, number, number]> = [
    [18, 62, 4, 0.2], [28, 74, 3, 0.9], [72, 68, 4, 0.5], [82, 56, 3, 1.2],
    [38, 80, 3, 1.5], [64, 82, 3, 0.1], [12, 44, 3, 1.7], [88, 40, 4, 0.7],
  ];

  return (
    <div
      id="kq-splash"
      className="dark:bg-none"
      style={{ position: 'fixed' }}
      role="status"
      aria-busy="true"
      aria-label="Loading KaizenQ"
    >
      <div className="kq-splash-dots" aria-hidden="true" />
      <div className="kq-splash-stage">
        <div className="kq-splash-orb" aria-hidden="true">
          <div className="kq-splash-aura" />
          <div className="kq-splash-ring" />
          <div className="kq-splash-ring2" />
          <svg className="kq-splash-draw" viewBox="0 0 260 260">
            <defs>
              <linearGradient id="kqSplashGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#38bdf8" />
                <stop offset=".5" stopColor="#818cf8" />
                <stop offset="1" stopColor="#e879f9" />
              </linearGradient>
            </defs>
            <circle cx="130" cy="130" r="121" />
          </svg>
          <img
            className="kq-splash-logo"
            src="/brand/kaizenq-logo.webp"
            alt=""
            width={224}
            height={224}
            decoding="async"
            draggable={false}
          />
          <div className="kq-splash-shine" />
          <div className="kq-splash-shadow" />
          {sparks.map(([left, top, size, delay], i) => (
            <span
              key={i}
              className="kq-spark"
              style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, animationDelay: `${delay}s` }}
            />
          ))}
        </div>
        <div className="kq-splash-word">Kaizen&nbsp;Q</div>
        <div className="kq-splash-tag">Learn &bull; Build &bull; Evolve</div>
        <div className="kq-splash-bar" aria-hidden="true"><i /></div>
      </div>
    </div>
  );
};

export default LoadingScreen;
