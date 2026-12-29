import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { isFirebaseConfigured } from '@/lib/firebaseConfig';
import { API_BASE_URL, API_CONFIGURED } from '@/config/api';
import { saveLocalAccount, type AuthUser } from '@/services/localAccount';
import { isAdminUserEmail } from '@/utils/adminAuth';
import type { UserProfile, UserRole } from '@/types/user';

export type { AuthUser };

const LOCAL_ACCOUNTS_KEY = 'kaizenq_local_accounts_v1';

// Firebase SDK is loaded lazily (dynamic import) so anonymous visitors don't
// preload the auth/firestore chunks with the entry bundle. The promise is
// cached; every auth action awaits it, preserving previous behavior.
type FirebaseModules = {
  auth: typeof import('firebase/auth');
  firestore: typeof import('firebase/firestore');
  firebaseAuth: import('firebase/auth').Auth | null;
  db: import('firebase/firestore').Firestore | null;
  githubAuthProvider: import('firebase/auth').GithubAuthProvider;
};
// Auth-only loader: firebase/auth + the auth-only app entry, WITHOUT
// firebase/firestore. Sign-in (especially the GitHub popup, which must open
// inside the click gesture) should never wait for the Firestore chunk.
type AuthModules = {
  auth: typeof import('firebase/auth');
  firebaseAuth: import('firebase/auth').Auth | null;
  githubAuthProvider: import('firebase/auth').GithubAuthProvider;
};
let authModulesPromise: Promise<AuthModules> | null = null;
const loadAuth = (): Promise<AuthModules> => {
  if (!authModulesPromise) {
    authModulesPromise = Promise.all([
      import('firebase/auth'),
      import('@/lib/firebaseAuth'),
    ]).then(([auth, lib]) => ({
      auth,
      firebaseAuth: lib.firebaseAuth,
      githubAuthProvider: lib.githubAuthProvider,
    }));
  }
  return authModulesPromise;
};

// Open the connection to the sign-in servers before the click, so the first
// request skips DNS and TLS. Browsers drop unused connections after ~10s,
// hence the re-warm.
const AUTH_ORIGINS = ['https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com'];
let lastWarmAt = 0;
const warmAuthConnection = () => {
  const now = Date.now();
  if (now - lastWarmAt < 10_000) return;
  lastWarmAt = now;
  AUTH_ORIGINS.forEach((href) => {
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = href;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
    setTimeout(() => link.remove(), 10_000);
  });
};

let firebaseModulesPromise: Promise<FirebaseModules> | null = null;
const loadFirebase = (): Promise<FirebaseModules> => {
  if (!firebaseModulesPromise) {
    firebaseModulesPromise = Promise.all([
      import('firebase/auth'),
      import('firebase/firestore'),
      import('@/lib/firebase'),
    ]).then(([auth, firestore, lib]) => ({
      auth,
      firestore,
      firebaseAuth: lib.firebaseAuth,
      db: lib.db,
      githubAuthProvider: lib.githubAuthProvider,
    }));
  }
  return firebaseModulesPromise;
};

function buildProfile(params: {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  photoURL?: string | null;
  provider?: string;
  githubUsername?: string;
  isVerified?: boolean;
}): UserProfile {
  const now = new Date().toISOString();
  return {
    uid: params.uid,
    fullName: params.name,
    name: params.name,
    email: params.email,
    photoURL: params.photoURL || null,
    role: params.role,
    provider: params.provider || 'password',
    providerId: params.provider || 'password',
    status: 'Active',
    createdAt: now,
    lastLogin: now,
    isVerified: params.isVerified ?? true,
    ...(params.githubUsername ? { githubUsername: params.githubUsername } : {}),
  };
}


function profileToAuthUser(profile: UserProfile): AuthUser {
  const providerId =
    profile.provider === 'github.com' || Boolean(profile.githubUsername)
      ? 'github.com'
      : profile.provider === 'google.com'
      ? 'google.com'
      : 'password';
  return {
    uid: profile.uid,
    email: profile.email || null,
    displayName: profile.fullName || profile.name || profile.email?.split('@')[0] || 'Learner',
    photoURL: profile.photoURL || null,
    emailVerified: Boolean(profile.isVerified ?? true),
    providerData: [{ providerId }],
    metadata: { creationTime: profile.createdAt, lastSignInTime: profile.lastLogin },
    getIdToken: async () => localStorage.getItem('shaivika_auth_token') || `local_jwt_${profile.uid}`,
  };
}

interface AuthContextType {
  user: AuthUser | null;
  userProfile: UserProfile | null;
  loading: boolean;
  isOAuthConfigured: boolean;
  signup: (
    name: string,
    email: string,
    password: string,
    role?: UserRole,
    extraProfile?: Partial<UserProfile>
  ) => Promise<void>;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<UserProfile | null>;
  signInWithGithub: (role?: UserRole, localDetails?: { email?: string; name?: string }) => Promise<UserProfile | null>;
  connectGithubRepos: () => Promise<string>;
  preloadAuth: () => void;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  refreshUserProfile: () => Promise<UserProfile | null>;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<UserProfile | null>;
  clearAuthCaches: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_CACHE_KEYS = [
  'shaivika_user',
  'shaivika_user_role',
  'user_role',
  'shaivika_auth_token',
  'token',
  'refreshToken',
  'shaivika_refresh_token',
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    try {
      const cached = localStorage.getItem('shaivika_user');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const cached = localStorage.getItem('shaivika_user');
      return cached ? profileToAuthUser(JSON.parse(cached)) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState<boolean>(true);

  // True while login/signup/GitHub is running. Those flows resolve the user
  // themselves, with the right role and name; letting onAuthStateChanged do it
  // too doubled every profile read and write.
  const explicitAuthRef = useRef(false);
  const runExplicitAuth = async <T,>(flow: () => Promise<T>): Promise<T> => {
    explicitAuthRef.current = true;
    try {
      return await flow();
    } finally {
      explicitAuthRef.current = false;
    }
  };

  const persistSession = (profile: UserProfile, authUser: AuthUser, token: string) => {
    setUserProfile(profile);
    setUser(authUser);
    try {
      localStorage.setItem('shaivika_user', JSON.stringify(profile));
      localStorage.setItem('shaivika_user_role', profile.role);
      localStorage.setItem('user_role', profile.role);
      localStorage.setItem('shaivika_auth_token', token);
      localStorage.setItem('token', token);
      window.dispatchEvent(new CustomEvent('shaivika_student_updated'));
    } catch {}
  };

  const clearAuthCaches = async (): Promise<void> => {
    AUTH_CACHE_KEYS.forEach((k) => {
      try {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      } catch {}
    });
    setUser(null);
    setUserProfile(null);
  };

  const resolveFirebaseUser = async (
    fbUser: FirebaseUser,
    roleHint: UserRole = 'student',
    githubUsername?: string,
    extraProfile?: Partial<UserProfile>
  ): Promise<UserProfile> => {
    const email = (fbUser.email || `${fbUser.uid}@users.noreply.github.com`).toLowerCase();
    const providerId =
      fbUser.providerData?.find((p) => p.providerId === 'github.com')?.providerId ||
      (githubUsername ? 'github.com' : 'password');

    let extraFields: Partial<UserProfile> = {};
    try {
      const extraRaw = localStorage.getItem(`kaizenq_profile_extra_${fbUser.uid}`);
      if (extraRaw) extraFields = JSON.parse(extraRaw);
    } catch {}

    const immediateExtra = { ...extraFields, ...(extraProfile || {}) };
    const role: UserRole = isAdminUserEmail(email)
      ? 'admin'
      : (immediateExtra.role as UserRole) || roleHint;
    const displayName =
      immediateExtra.fullName ||
      immediateExtra.name ||
      fbUser.displayName ||
      githubUsername ||
      email.split('@')[0] ||
      'Learner';

    const buildMergedProfile = (extra: Partial<UserProfile>): UserProfile => {
      const resolvedRole: UserRole = isAdminUserEmail(email)
        ? 'admin'
        : (extra.role as UserRole) || roleHint;
      const resolvedName =
        extra.fullName ||
        extra.name ||
        fbUser.displayName ||
        githubUsername ||
        email.split('@')[0] ||
        'Learner';

      const base = buildProfile({
        uid: fbUser.uid,
        email,
        name: resolvedName,
        role: resolvedRole,
        photoURL: extra.photoURL || fbUser.photoURL,
        provider: providerId,
        githubUsername: githubUsername || extra.githubUsername,
        isVerified: Boolean(fbUser.emailVerified ?? true),
      });

      return {
        ...base,
        ...extra,
        uid: fbUser.uid,
        email,
        fullName: resolvedName,
        name: resolvedName,
        role: resolvedRole,
        provider: providerId,
        providerId,
        updatedAt: new Date().toISOString(),
      };
    };

    const immediateProfile = buildMergedProfile(immediateExtra);
    const authUser: AuthUser = {
      uid: fbUser.uid,
      email: fbUser.email || email,
      displayName,
      photoURL: immediateProfile.photoURL || fbUser.photoURL || null,
      emailVerified: Boolean(fbUser.emailVerified ?? true),
      providerData: [{ providerId }],
      metadata: {
        creationTime: fbUser.metadata?.creationTime,
        lastSignInTime: fbUser.metadata?.lastSignInTime,
      },
      getIdToken: () => fbUser.getIdToken(),
    };

    const cachedToken = localStorage.getItem('shaivika_auth_token') || `fb_session_${fbUser.uid}`;
    persistSession(immediateProfile, authUser, cachedToken);
    setLoading(false);

    // Sync token & Firestore profile in the background so authentication never blocks UI navigation
    void (async () => {
      try {
        let firestoreProfile: Partial<UserProfile> = {};
        const [freshToken, { db, firestore }] = await Promise.all([
          fbUser.getIdToken().catch(() => cachedToken),
          loadFirebase().catch(() => ({ db: null, firestore: null as any })),
        ]);
        if (db) {
          try {
            const snap = await firestore.getDoc(firestore.doc(db, 'profiles', fbUser.uid));
            if (snap.exists()) {
              firestoreProfile = snap.data() as Partial<UserProfile>;
            }
          } catch {}
        }

        const syncedProfile = buildMergedProfile({
          ...firestoreProfile,
          ...extraFields,
          ...(extraProfile || {}),
        });

        if (db) {
          try {
            await firestore.setDoc(
              firestore.doc(db, 'profiles', syncedProfile.uid),
              {
                ...syncedProfile,
                id: syncedProfile.uid,
                full_name: syncedProfile.fullName,
                avatar_url: syncedProfile.photoURL || null,
                github_url: syncedProfile.githubUrl || '',
                linkedin_url: syncedProfile.linkedin || '',
                portfolio_url: syncedProfile.portfolio || '',
              },
              { merge: true }
            );
          } catch {}
        }

        persistSession(syncedProfile, authUser, freshToken);
      } catch {}
    })();

    return immediateProfile;
  };

  useEffect(() => {
    let isMounted = true;
    const cleanups: Array<() => void> = [];

    async function initAuth() {
      if (!isFirebaseConfigured) {
        if (isMounted) setLoading(false);
        return;
      }
      try {
        const { auth, firebaseAuth } = await loadAuth();
        if (!isMounted || !firebaseAuth) {
          if (isMounted) setLoading(false);
          return;
        }
        auth
          .getRedirectResult(firebaseAuth)
          .then(async (res) => {
            if (!isMounted || !res?.user) return;
            const info = auth.getAdditionalUserInfo(res);
            const ghUsername =
              info?.username ||
              ((res as any)?._tokenResponse?.screenName as string | undefined) ||
              undefined;
            if (ghUsername) {
              try {
                localStorage.setItem(`kaizenq_gh_username_${res.user.uid}`, ghUsername);
              } catch {}
            }
            const ghProfile = (info?.profile || {}) as Record<string, any>;
            const refCode = (() => {
              try { return localStorage.getItem('kq_referral_code') || undefined; } catch { return undefined; }
            })();
            await resolveFirebaseUser(res.user, 'student', ghUsername, {
              ...(ghProfile.bio ? { bio: String(ghProfile.bio) } : {}),
              ...(refCode ? { referredBy: refCode } : {}),
            } as any);
            if (refCode) {
              try { localStorage.removeItem('kq_referral_code'); } catch {}
            }
          })
          .catch((err: any) => {
            if (!isMounted) return;
            const code = String(err?.code || err?.message || 'unknown').toLowerCase();
            if (code && !code.includes('popup-closed-by-user')) {
              console.warn('[AuthContext] GitHub redirect notice:', err);
              try {
                sessionStorage.setItem('kaizenq_auth_error', `${err?.code || ''} ${err?.message || ''}`.trim());
                window.dispatchEvent(new CustomEvent('kaizenq_auth_error'));
              } catch {}
            }
          });

        const unsubFb = auth.onAuthStateChanged(firebaseAuth, async (fbUser) => {
          if (!isMounted || explicitAuthRef.current) return;
          if (!fbUser) {
            // Clear stale Firebase-backed cached sessions so protected admin routes
            // never appear authenticated when Firebase Auth has no active user.
            try {
              const cachedToken = localStorage.getItem('shaivika_auth_token') || '';
              const isNonFirebaseSession =
                cachedToken.startsWith('local_jwt_') || cachedToken.startsWith('java_jwt_');
              if (!isNonFirebaseSession && localStorage.getItem('shaivika_user')) {
                await clearAuthCaches();
              }
            } catch {}
            return;
          }
          let cachedGhUsername: string | undefined;
          try {
            cachedGhUsername = localStorage.getItem(`kaizenq_gh_username_${fbUser.uid}`) || undefined;
          } catch {}
          await resolveFirebaseUser(fbUser, 'student', cachedGhUsername);
        });
        cleanups.push(unsubFb);
      } catch {
        // Firebase chunk failed to load; local/cached session still works.
      }
      if (isMounted) setLoading(false);
    }

    // Returning users (cached profile) and auth/protected routes load Firebase
    // immediately; anonymous public pages defer it to idle so it never
    // competes with first paint.
    const hasCachedSession = (() => {
      try {
        return Boolean(localStorage.getItem('shaivika_user'));
      } catch {
        return false;
      }
    })();
    const path = typeof window !== 'undefined' ? window.location.pathname : '';
    const needsAuthNow =
      hasCachedSession || /^\/(auth|dashboard|admin|profile|settings|login|signup|register)/.test(path);
    if (needsAuthNow) {
      void initAuth();
    } else if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(() => void initAuth(), { timeout: 3000 });
      cleanups.push(() => window.cancelIdleCallback(idleId));
      if (isMounted) setLoading(false);
    } else {
      const timer = setTimeout(() => void initAuth(), 1200);
      cleanups.push(() => clearTimeout(timer));
      if (isMounted) setLoading(false);
    }
    return () => {
      isMounted = false;
      cleanups.forEach((fn) => fn());
    };
  }, []);

  const signup = async (
    name: string,
    email: string,
    password: string,
    role: UserRole = 'student',
    extraProfile?: Partial<UserProfile>
  ): Promise<void> => {
    const cleanEmail = email.toLowerCase().trim();
    const resolvedRole: UserRole = isAdminUserEmail(cleanEmail) ? 'admin' : role;

    const { auth, firebaseAuth } = isFirebaseConfigured
      ? await loadAuth()
      : { auth: null as any, firebaseAuth: null };
    if (firebaseAuth) {
      await runExplicitAuth(async () => {
        const cred = await auth.createUserWithEmailAndPassword(firebaseAuth, cleanEmail, password);
        // The student should not wait for these two; the name is already in
        // the profile saved below.
        void auth.updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
        void auth.sendEmailVerification(cred.user).catch(() => {});
        await resolveFirebaseUser(cred.user, resolvedRole, extraProfile?.githubUsername, {
          ...extraProfile,
          fullName: name.trim(),
          name: name.trim(),
        });
      });
      return;
    }

    const localAuth = saveLocalAccount(cleanEmail, password, name.trim(), resolvedRole);
    const profile: UserProfile = {
      ...buildProfile({
        uid: localAuth.uid,
        email: cleanEmail,
        name: name.trim(),
        role: resolvedRole,
        provider: 'password',
      }),
      ...(extraProfile || {}),
      uid: localAuth.uid,
      email: cleanEmail,
      fullName: name.trim(),
      name: name.trim(),
    };
    persistSession(profile, localAuth, `local_jwt_${localAuth.uid}`);
  };

  const login = async (email: string, password: string, _rememberMe = true): Promise<UserProfile | null> => {
    const cleanEmail = email.toLowerCase().trim();

    const { auth, firebaseAuth } = isFirebaseConfigured
      ? await loadAuth().catch(() => ({ auth: null as any, firebaseAuth: null }))
      : { auth: null as any, firebaseAuth: null };
    if (firebaseAuth) {
      try {
        return await runExplicitAuth(async () => {
          const cred = await auth.signInWithEmailAndPassword(firebaseAuth, cleanEmail, password);
          return resolveFirebaseUser(cred.user);
        });
      } catch (err: any) {
        if (!API_CONFIGURED || (!cleanEmail.endsWith('@kaizenq.in') && !isAdminUserEmail(cleanEmail))) {
          throw err;
        }
      }
    }

    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      if (res.ok) {
        const json = await res.json();
        const backendUser = json?.data?.user || json?.user;
        const token = json?.data?.accessToken || json?.token || `java_jwt_${Date.now()}`;
        if (backendUser) {
          const role: UserRole = isAdminUserEmail(cleanEmail) ? 'admin' : ((backendUser.role || 'student').toLowerCase() as UserRole);
          const profile = buildProfile({
            uid: backendUser.id || backendUser.uid || `usr_${Date.now()}`,
            email: cleanEmail,
            name: backendUser.fullName || backendUser.name || cleanEmail.split('@')[0],
            role,
          });
          persistSession(profile, profileToAuthUser(profile), token);
          return profile;
        }
      }
    } catch {}

    let matchedLocal: any = null;
    try {
      const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
      const list: any[] = raw ? JSON.parse(raw) : [];
      matchedLocal = list.find((a) => a.email === cleanEmail);
      if (matchedLocal && matchedLocal.password !== password) {
        throw new Error('Invalid email or password.');
      }
    } catch (e: any) {
      if (e?.message === 'Invalid email or password.') throw e;
    }

    if (matchedLocal || !firebaseAuth) {
      const role: UserRole = isAdminUserEmail(cleanEmail)
        ? 'admin'
        : ((matchedLocal?.role as UserRole) || 'student');
      const uid = matchedLocal?.uid || `usr_${btoa(cleanEmail).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;
      const name = matchedLocal?.fullName || cleanEmail.split('@')[0];
      const profile = buildProfile({ uid, email: cleanEmail, name, role });
      persistSession(profile, profileToAuthUser(profile), `local_jwt_${uid}`);
      return profile;
    }

    throw new Error('Invalid email or password.');
  };

  // Warm the Firebase chunks before the user clicks, so the GitHub popup
  // opens instantly inside the click gesture (no popup-blocker delay).
  const preloadAuth = () => {
    if (!isFirebaseConfigured) return;
    warmAuthConnection();
    void loadAuth().catch(() => {});
  };

  const signInWithGithub = async (
    role: UserRole = 'student',
    _localDetails?: { email?: string; name?: string }
  ): Promise<UserProfile | null> => {
    if (!isFirebaseConfigured) {
      throw new Error(
        'Firebase GitHub Auth is not configured. Add VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID in frontend/.env.'
      );
    }
    const { auth, firebaseAuth, githubAuthProvider } = await loadAuth();
    if (!firebaseAuth) {
      throw new Error(
        'Firebase GitHub Auth is not configured. Add VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID in frontend/.env.'
      );
    }

    // Redirect flow (not popup): popup postMessage return hangs in several
    // browsers with third-party cookie restrictions, leaving users stuck
    // after selecting their GitHub account. Redirect returns to
    // /auth/login where getRedirectResult + auto-redirect finish login.
    try {
      localStorage.setItem('kaizenq_github_role', role);
    } catch {}
    return runExplicitAuth(async () => {
      const result = await auth.signInWithPopup(firebaseAuth, githubAuthProvider);
      const ghUsername = (auth.getAdditionalUserInfo(result)?.username as string) || undefined;
      return resolveFirebaseUser(result.user, role, ghUsername);
    });
  };

  // Student explicitly connects GitHub with `repo` scope so admin can see
  // their private repositories/projects. Token is stored ONLY in
  // profiles/{uid}/private/github (owner write, admin read via rules);
  // the public profile doc only gets githubConnected=true. NOTE: client-side
  // token storage is a stopgap — move to a backend vault later.
  const connectGithubRepos = async (): Promise<string> => {
    if (!isFirebaseConfigured) throw new Error('Firebase is not configured.');
    const { auth, firebaseAuth } = await loadAuth();
    if (!firebaseAuth?.currentUser) throw new Error('Please sign in first, then connect GitHub.');
    const provider = new auth.GithubAuthProvider();
    provider.addScope('read:user');
    provider.addScope('user:email');
    provider.addScope('repo');
    const current = firebaseAuth.currentUser;
    const alreadyGithub = current.providerData.some((p) => p.providerId === 'github.com');
    const result = alreadyGithub
      ? await auth.reauthenticateWithPopup(current, provider)
      : await auth.linkWithPopup(current, provider);
    const credential = auth.GithubAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    if (!accessToken) throw new Error('GitHub did not return an access token. Please try again.');
    const ghUsername = (auth.getAdditionalUserInfo(result)?.username as string) || undefined;
    const { db, firestore } = await loadFirebase();
    if (db) {
      await firestore.setDoc(
        firestore.doc(db, 'profiles', current.uid, 'private', 'github'),
        { accessToken, username: ghUsername || '', scopes: ['read:user', 'user:email', 'repo'], connectedAt: new Date().toISOString() },
        { merge: true }
      );
      await firestore.setDoc(
        firestore.doc(db, 'profiles', current.uid),
        {
          githubConnected: true,
          ...(ghUsername ? { githubUsername: ghUsername, githubUrl: `https://github.com/${ghUsername}` } : {}),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }
    if (ghUsername) {
      try { localStorage.setItem(`kaizenq_gh_username_${current.uid}`, ghUsername); } catch {}
      await updateUserProfile({ githubUsername: ghUsername, githubUrl: `https://github.com/${ghUsername}`, githubConnected: true } as Partial<UserProfile>);
    }
    return ghUsername || '';
  };

  const logout = async (): Promise<void> => {
    if (isFirebaseConfigured) {
      try {
        const { auth, firebaseAuth } = await loadAuth();
        if (firebaseAuth) {
          await auth.signOut(firebaseAuth).catch(() => {});
        }
      } catch {}
    }
    await clearAuthCaches();
  };

  const resetPassword = async (email: string): Promise<void> => {
    const cleanEmail = email.toLowerCase().trim();
    if (isFirebaseConfigured) {
      const { auth, firebaseAuth } = await loadAuth();
      if (firebaseAuth) {
        await auth.sendPasswordResetEmail(firebaseAuth, cleanEmail);
        return;
      }
    }

    await fetch(`${API_BASE_URL}/email/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType: 'PASSWORD_RESET', recipientEmail: cleanEmail }),
    }).catch(() => {});
  };

  const sendVerificationEmail = async (): Promise<void> => {
    if (!isFirebaseConfigured) return;
    try {
      const { auth, firebaseAuth } = await loadAuth();
      if (firebaseAuth?.currentUser) {
        await auth.sendEmailVerification(firebaseAuth.currentUser).catch(() => {});
      }
    } catch {}
  };

  const refreshUserProfile = async (): Promise<UserProfile | null> => {
    if (isFirebaseConfigured) {
      try {
        const { firebaseAuth } = await loadAuth();
        if (firebaseAuth?.currentUser) {
          return await resolveFirebaseUser(firebaseAuth.currentUser);
        }
      } catch {}
    }
    return userProfile;
  };

  const updateUserProfile = async (updates: Partial<UserProfile>): Promise<UserProfile | null> => {
    if (!userProfile) return null;
    const nextName = (updates.fullName ?? updates.name ?? userProfile.fullName ?? userProfile.name ?? 'Learner').trim();
    const updated: UserProfile = {
      ...userProfile,
      ...updates,
      fullName: nextName,
      name: nextName,
      updatedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(`kaizenq_profile_extra_${updated.uid}`, JSON.stringify({
        fullName: updated.fullName,
        name: updated.name,
        headline: updated.headline,
        phone: updated.phone,
        college: updated.college,
        branch: updated.branch,
        year: updated.year,
        semester: updated.semester,
        bio: updated.bio,
        skills: updated.skills,
        githubUrl: updated.githubUrl,
        githubUsername: updated.githubUsername,
        linkedin: updated.linkedin,
        portfolio: updated.portfolio,
      }));
    } catch {}

    try {
      const rawAccounts = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
      if (rawAccounts) {
        const accounts = JSON.parse(rawAccounts);
        const emailKey = updated.email.toLowerCase().trim();
        if (accounts[emailKey]) {
          accounts[emailKey].profile = updated;
          localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
        }
      }
    } catch {}

    try {
      const { db, firestore } = isFirebaseConfigured
        ? await loadFirebase()
        : { db: null, firestore: null as any };
      if (db) {
        await firestore.setDoc(
          firestore.doc(db, 'profiles', updated.uid),
          {
            ...updates,
            id: updated.uid,
            email: updated.email,
            fullName: updated.fullName,
            full_name: updated.fullName,
            role: updated.role,
            bio: updated.bio || null,
            githubUsername: updated.githubUsername || null,
            github_username: updated.githubUsername || null,
            githubUrl: updated.githubUrl || null,
            github_url: updated.githubUrl || null,
            linkedin: updated.linkedin || null,
            linkedin_url: updated.linkedin || null,
            portfolio: updated.portfolio || null,
            portfolio_url: updated.portfolio || null,
            updatedAt: updated.updatedAt,
          },
          { merge: true }
        );
      }
    } catch {}

    const token = localStorage.getItem('shaivika_auth_token') || `local_jwt_${updated.uid}`;
    persistSession(updated, profileToAuthUser(updated), token);
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        loading,
        isOAuthConfigured: isFirebaseConfigured,
        signup,
        login,
        signInWithGithub,
        connectGithubRepos,
        preloadAuth,
        logout,
        resetPassword,
        sendVerificationEmail,
        refreshUserProfile,
        updateUserProfile,
        clearAuthCaches,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
