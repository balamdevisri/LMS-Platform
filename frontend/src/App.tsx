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
 * Dismiss the inline splash from index.html (actual 3D logo building reveal).
 * It paints before the JS bundle, so we only hold it long enough for the
 * logo to finish building (min ~2.8s from first paint: patches assemble by ~1.9s, completed logo holds with glow, then fade), then fade out.
 * The 6s failsafe in index.html covers a failed bundle.
 */
function useSplashDismiss() {
  useEffect(() => {
    const splash = document.getElementById('kq-splash');
    if (!splash) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const minShow = reduced ? 250 : 2800;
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
