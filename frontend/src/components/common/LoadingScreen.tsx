import React, { useEffect } from 'react';

/**
 * In-app loading screen: the actual 3D KaizenQ logo building into view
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
        <div className="kq-logo-real" aria-hidden="true">
          <img className="kq-logo-ghost" src="/brand/kaizenq-logo.webp" alt="" />
          <img className="kq-logo-main" src="/brand/kaizenq-logo.webp" alt="" />
          <span className="kq-logo-shine" />
        </div>
        <div className="kq-splash-word">Kaizen<b>Q</b></div>
      </div>
    </div>
  );
};

export default LoadingScreen;
