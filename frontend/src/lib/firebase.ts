import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GithubAuthProvider, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import type { Analytics } from 'firebase/analytics';
import { firebaseConfig, isFirebaseConfigured } from './firebaseConfig';

export { isFirebaseConfigured };

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const firebaseAuth: Auth | null = firebaseApp ? getAuth(firebaseApp) : null;
export const db: Firestore | null = firebaseApp ? getFirestore(firebaseApp) : null;

// Analytics is loaded lazily at idle so the analytics chunk never blocks
// first paint or auth/course loading.
export let firebaseAnalytics: Analytics | null = null;
if (firebaseApp && typeof window !== 'undefined' && firebaseConfig.measurementId) {
  const initAnalytics = () => {
    void import('firebase/analytics')
      .then(async ({ getAnalytics, isSupported }) => {
        if (firebaseApp && (await isSupported())) {
          firebaseAnalytics = getAnalytics(firebaseApp);
        }
      })
      .catch(() => {});
  };
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(initAnalytics, { timeout: 4000 });
  } else {
    setTimeout(initAnalytics, 2000);
  }
}

export const githubAuthProvider = new GithubAuthProvider();
githubAuthProvider.addScope('read:user');
githubAuthProvider.addScope('user:email');
githubAuthProvider.setCustomParameters({ allow_signup: 'true' });
