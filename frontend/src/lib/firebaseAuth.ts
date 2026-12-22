import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GithubAuthProvider, type Auth } from 'firebase/auth';
import { firebaseConfig, isFirebaseConfigured } from './firebaseConfig';

// Auth-only Firebase entry: deliberately does NOT import firebase/firestore,
// so the GitHub sign-in popup never waits for the (much larger) Firestore
// chunk to download. Firestore loads separately, in the background, only
// when a profile/course sync actually needs it. The app instance is shared
// with lib/firebase via getApps()/getApp(), so both see the same session.
export const firebaseApp: FirebaseApp | null = isFirebaseConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const firebaseAuth: Auth | null = firebaseApp ? getAuth(firebaseApp) : null;

export const githubAuthProvider = new GithubAuthProvider();
githubAuthProvider.addScope('read:user');
githubAuthProvider.addScope('user:email');
githubAuthProvider.setCustomParameters({ allow_signup: 'true' });
