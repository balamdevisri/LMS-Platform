import { useEffect } from 'react';
import { AppRouter } from './routes';
import { AuthProvider } from './contexts/AuthContext';
import { CourseProvider } from './contexts/CourseContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Toaster } from 'sonner';

declare global {
  interface Window {
    __kqSplashStart?: number;
  }
}

/**
 * Dismiss the inline splash from index.html (logo drawn stroke by stroke).
 * It paints before the JS bundle, so we only hold it long enough for the
 * logo to finish drawing (min ~2.6s from first paint: every stroke/fill/node completes (~2.1s), completed logo holds with glow, then fade), then fade out.
 * The 6s failsafe in index.html covers a failed bundle.
 */
function useSplashDismiss() {
  useEffect(() => {
    const splash = document.getElementById('kq-splash');
    if (!splash) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const minShow = reduced ? 250 : 2600;
    const elapsed = performance.now() - (window.__kqSplashStart ?? performance.now());
    const wait = Math.max(0, minShow - elapsed);
    const exitTimer = setTimeout(() => {
      splash.classList.add('kq-splash-exit');
      setTimeout(() => splash.remove(), 650);
    }, wait);
    return () => clearTimeout(exitTimer);
  }, []);
}

function App() {
  useSplashDismiss();
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <CourseProvider>
            <AppRouter />
            <Toaster position="top-right" richColors />
          </CourseProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
