declare global {
  interface Window {
    __kqSplashStart?: number;
    /** True when this browser has never shown the full intro before. */
    __kqIntro?: boolean;
  }
}

/** Put this attribute on placeholders, so the intro waits for the real page. */
export const ROUTE_LOADING = 'data-route-loading';

const LOGO_RATIO = 1.5;
const GLIDE_MS = 480;
const TIMING = {
  // min: let the motion finish. max: after this, show the page placeholder instead.
  intro: { min: 1850, max: 3500 },
  quick: { min: 300, max: 1500 },
  still: { min: 0, max: 1500 },
};

function headerLogo(): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>('[data-brand-mark]')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth) return el;
  }
  return null;
}

function leave(splash: HTMLElement, glide: boolean): void {
  const logo = splash.querySelector<HTMLElement>('.kqf-form');
  const target = glide ? headerLogo() : null;
  if (!logo || !target || !logo.animate) {
    splash.classList.add('kq-splash-exit');
    setTimeout(() => splash.remove(), 300);
    return;
  }

  const from = logo.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const scale = Math.min(to.width, to.height * LOGO_RATIO) / from.width;
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - (from.top + from.height / 2);
  target.style.visibility = 'hidden';
  splash.classList.add('kq-splash-exit', 'kq-splash-glide');
  logo.animate(
    [{ transform: 'none' }, { transform: `translate(${x}px, ${y}px) scale(${scale})` }],
    { duration: GLIDE_MS, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }
  );
  // A timer, not the animation's own end event: that never comes while the tab is hidden.
  setTimeout(() => {
    target.style.visibility = '';
    splash.remove();
  }, GLIDE_MS + 20);
}

/** Close the intro from index.html once the page behind it is ready. */
export function dismissSplash(): () => void {
  const splash = document.getElementById('kq-splash');
  if (!splash) return () => {};
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const { min, max } = TIMING[still ? 'still' : window.__kqIntro ? 'intro' : 'quick'];
  const start = window.__kqSplashStart ?? performance.now();

  const timer = setInterval(() => {
    const shown = performance.now() - start;
    const loading = document.querySelector(`#root [${ROUTE_LOADING}]`);
    if (shown < min || (loading && shown < max)) return;
    clearInterval(timer);
    leave(splash, Boolean(window.__kqIntro) && !still);
  }, 40);
  return () => clearInterval(timer);
}
