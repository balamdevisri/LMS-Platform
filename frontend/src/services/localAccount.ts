// Local (browser-only) account helpers with no Firebase/axios imports, so
// AuthContext can use them without pulling the Firebase SDK or axios into
// the entry bundle. `authService.ts` re-exports these for compatibility.

const LOCAL_ACCOUNTS_KEY = 'kaizenq_local_accounts_v1';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerData: Array<{ providerId: string }>;
  metadata?: { creationTime?: string; lastSignInTime?: string };
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

export function saveLocalAccount(email: string, password: string, fullName: string, role = 'student'): AuthUser {
  const cleanEmail = email.toLowerCase().trim();
  const uid = `usr_${btoa(cleanEmail).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;
  const now = new Date().toISOString();

  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    const list: any[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((a) => a.email === cleanEmail);
    const record = { uid, email: cleanEmail, password, fullName, role, createdAt: now };
    if (idx >= 0) list[idx] = { ...list[idx], ...record };
    else list.push(record);
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(list));
  } catch {}

  return {
    uid,
    email: cleanEmail,
    displayName: fullName || cleanEmail.split('@')[0],
    photoURL: null,
    emailVerified: true,
    providerData: [{ providerId: 'password' }],
    metadata: { creationTime: now, lastSignInTime: now },
    getIdToken: async () => localStorage.getItem('shaivika_auth_token') || `local_jwt_${uid}`,
  };
}

