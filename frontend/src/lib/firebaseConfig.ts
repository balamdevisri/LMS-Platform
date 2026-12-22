// Firebase web config only — no `firebase/*` imports in this module, so the
// entry bundle can check `isFirebaseConfigured` without preloading the
// Firebase SDK chunks. The SDK itself is loaded lazily via `@/lib/firebase`.
const env = import.meta.env as Record<string, string | undefined>;

// Auth domain MUST match the exact origin host (www.kaizenq.in), otherwise
// the GitHub popup handler is cross-origin and sign-in hangs / never returns.
// Vercel rewrites /__/auth/* to the Firebase handler on this same domain.
const resolvedAuthDomain =
  typeof window !== 'undefined' && window.location.hostname.endsWith('kaizenq.in')
    ? window.location.hostname
    : (env.VITE_FIREBASE_AUTH_DOMAIN || 'kaizenq-9f2a1.firebaseapp.com').trim();

export const firebaseConfig = {
  apiKey: (env.VITE_FIREBASE_API_KEY || 'AIzaSyD3pUv3dGpd5-duf8hOrf1CsOw_HzqtuUI').trim(),
  authDomain: resolvedAuthDomain,
  projectId: (env.VITE_FIREBASE_PROJECT_ID || 'kaizenq-9f2a1').trim(),
  storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET || 'kaizenq-9f2a1.firebasestorage.app').trim(),
  messagingSenderId: (env.VITE_FIREBASE_MESSAGING_SENDER_ID || '507144051978').trim(),
  appId: (env.VITE_FIREBASE_APP_ID || '1:507144051978:web:e79ce39928b2abdcfbeef3').trim(),
  measurementId: (env.VITE_FIREBASE_MEASUREMENT_ID || 'G-B0VZD50CGT').trim(),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

