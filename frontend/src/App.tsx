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
    __kqSplashMs?: number;
  }
}

/** Dismiss the inline splash from index.html once the logo has finished building. */
function useSplashDismiss() {
  useEffect(() => {
    const splash = document.getElementById('kq-splash');
    if (!splash) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const minShow = reduced ? 150 : (window.__kqSplashMs ?? 3400);
    const elapsed = performance.now() - (window.__kqSplashStart ?? performance.now());
    const wait = Math.max(0, minShow - elapsed);
    const exitTimer = setTimeout(() => {
      splash.classList.add('kq-splash-exit');
      setTimeout(() => splash.remove(), 500);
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
