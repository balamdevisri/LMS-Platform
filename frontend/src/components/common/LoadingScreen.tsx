import React, { useEffect } from 'react';

/**
 * In-app loading screen: the KaizenQ logo drawn stroke by stroke, then filled
 * (styles live inline in index.html so the first paint matches exactly).
 */
export const LoadingScreen: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  useEffect(() => {
    if (!onComplete) return;
    const t = setTimeout(onComplete, 2600);
    return () => clearTimeout(t);
  }, [onComplete]);

  return (
    <div id="kq-splash" style={{ position: 'fixed' }} role="status" aria-busy="true" aria-label="Loading KaizenQ">
      <div className="kq-splash-stage">
        <svg className="kq-logo-draw" viewBox="0 0 500 500" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="kqLoadcircle" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stopColor="#00D2FF"/><stop offset="35%" stopColor="#0094FF"/><stop offset="70%" stopColor="#0052D4"/><stop offset="100%" stopColor="#0033B8"/></linearGradient>
          <linearGradient id="kqLoadk" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#0099FF"/><stop offset="50%" stopColor="#0058E6"/><stop offset="100%" stopColor="#0038B8"/></linearGradient>
          <linearGradient id="kqLoadtail" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#0052D4"/><stop offset="50%" stopColor="#0094FF"/><stop offset="100%" stopColor="#00D2FF"/></linearGradient>
          <linearGradient id="kqLoadarrow" x1="50%" y1="100%" x2="50%" y2="0%"><stop offset="0%" stopColor="#0072FF"/><stop offset="100%" stopColor="#00D2FF"/></linearGradient>
        </defs>
        <circle className="kq-node" pathLength="100" style={{ '--d': '1.02s', '--dur': '.32s' } as React.CSSProperties} cx="55" cy="210" r="11" stroke="url(#kqLoadcircle)" strokeWidth="7"/>
        <path className="kq-fillshape" pathLength="100" style={{ '--d': '1.08s', '--dur': '.34s' } as React.CSSProperties} d="M 68 210 L 115 210 L 138 200 L 140 216 L 122 216 L 68 210" fill="url(#kqLoadcircle)" stroke="url(#kqLoadcircle)"/>
        <circle className="kq-node" pathLength="100" style={{ '--d': '1.10s', '--dur': '.32s' } as React.CSSProperties} cx="98" cy="240" r="11" stroke="url(#kqLoadcircle)" strokeWidth="7"/>
        <path className="kq-fillshape" pathLength="100" style={{ '--d': '1.16s', '--dur': '.34s' } as React.CSSProperties} d="M 111 240 L 135 240 L 158 230 L 160 248 L 138 248 L 111 240" fill="url(#kqLoadcircle)" stroke="url(#kqLoadcircle)"/>
        <circle className="kq-node" pathLength="100" style={{ '--d': '1.18s', '--dur': '.32s' } as React.CSSProperties} cx="30" cy="270" r="11" stroke="url(#kqLoadcircle)" strokeWidth="7"/>
        <path className="kq-fillshape" pathLength="100" style={{ '--d': '1.24s', '--dur': '.36s' } as React.CSSProperties} d="M 43 270 L 125 270 L 140 258 L 142 278 L 122 278 L 43 270" fill="url(#kqLoadcircle)" stroke="url(#kqLoadcircle)"/>
        <path className="kq-fillshape" pathLength="100" style={{ '--d': '1.30s', '--dur': '.30s' } as React.CSSProperties} d="M 130 270 L 160 255 L 160 288 L 130 270" fill="url(#kqLoadcircle)" stroke="url(#kqLoadcircle)"/>
        <circle className="kq-node" pathLength="100" style={{ '--d': '1.26s', '--dur': '.32s' } as React.CSSProperties} cx="80" cy="302" r="11" stroke="url(#kqLoadcircle)" strokeWidth="7"/>
        <path className="kq-fillshape" pathLength="100" style={{ '--d': '1.32s', '--dur': '.32s' } as React.CSSProperties} d="M 93 302 L 130 302 L 150 292 L 150 310 L 93 302" fill="url(#kqLoadcircle)" stroke="url(#kqLoadcircle)"/>
        <path className="kq-ring" pathLength="100" style={{ '--d': '.05s', '--dur': '.90s' } as React.CSSProperties} d="M 138 185 A 155 155 0 1 1 330 372" stroke="url(#kqLoadcircle)" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round"/>
        <path className="kq-ring" pathLength="100" style={{ '--d': '.82s', '--dur': '.20s' } as React.CSSProperties} d="M 148 318 A 155 155 0 0 1 140 310" stroke="url(#kqLoadcircle)" strokeWidth="34" strokeLinecap="round"/>
        <path className="kq-fillshape" pathLength="100" style={{ '--d': '.42s', '--dur': '.52s' } as React.CSSProperties} d="M 172 144 L 222 144 L 222 324 L 172 324 Z" fill="url(#kqLoadk)" stroke="url(#kqLoadk)"/>
        <path className="kq-fillshape" pathLength="100" style={{ '--d': '.66s', '--dur': '.46s' } as React.CSSProperties} d="M 222 232 L 305 144 L 358 144 L 260 250 Z" fill="url(#kqLoadk)" stroke="url(#kqLoadk)"/>
        <path className="kq-fillshape" pathLength="100" style={{ '--d': '.86s', '--dur': '.56s' } as React.CSSProperties} d="M 235 218 L 382 376 L 472 412 L 428 412 L 298 280 L 222 248 Z" fill="url(#kqLoadk)" stroke="url(#kqLoadk)"/>
        <path className="kq-fillshape" pathLength="100" style={{ '--d': '1.06s', '--dur': '.36s' } as React.CSSProperties} d="M 334 298 L 382 298 L 440 376 L 392 376 Z" fill="url(#kqLoadtail)" stroke="url(#kqLoadtail)"/>
        <path className="kq-fillshape" pathLength="100" style={{ '--d': '1.16s', '--dur': '.42s' } as React.CSSProperties} d="M 324 242 L 344 200 L 364 242 L 350 242 L 350 298 L 338 298 L 338 242 Z" fill="url(#kqLoadarrow)" stroke="url(#kqLoadarrow)"/>
      </svg>
        <div className="kq-splash-word">Kaizen<b>Q</b></div>
      </div>
    </div>
  );
};

export default LoadingScreen;
