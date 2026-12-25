/**
 * Lightweight Firebase Admin SDK bootstrap + ID token verification for
 * serverless endpoints that don't need PDF/certificate assets.
 *
 * Uses the same env vars as certificate.js:
 *   FIREBASE_SERVICE_ACCOUNT_JSON (preferred), or
 *   FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 */
import admin from 'firebase-admin';

let adminApp;

export function getAdmin() {
  if (adminApp) return adminApp;
  let credential;
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    credential = admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  } else if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    credential = admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    });
  } else {
    const err = new Error(
      'Firebase Admin credentials are not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON in Vercel.'
    );
    err.statusCode = 503;
    throw err;
  }
  adminApp = admin.apps.length ? admin.app() : admin.initializeApp({ credential });
  return adminApp;
}

export async function verifyBearerToken(req) {
  const header = req.headers.authorization || req.headers.Authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) {
    const err = new Error('Missing Firebase ID token');
    err.statusCode = 401;
    throw err;
  }
  try {
    return await getAdmin().auth().verifyIdToken(token);
  } catch (e) {
    if (e && e.statusCode) throw e;
    const err = new Error('Invalid or expired Firebase ID token');
    err.statusCode = 401;
    throw err;
  }
}
