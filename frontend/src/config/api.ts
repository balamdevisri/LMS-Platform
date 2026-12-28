/**
 * Centralized API configuration.
 *
 * Audit fix (2026-12-21, C1): the previous version silently fell back to
 * `${window.location.origin}/api` in production when VITE_API_URL was unset,
 * so every /api/v1/* call hit the SPA shell and parsed HTML as JSON.
 * Now configuration is explicit:
 *  - VITE_API_URL / VITE_BACKEND_URL set  -> use it (normalized to .../api/v1)
 *  - dev build, unset                     -> http://localhost:8080/api/v1
 *  - production build, unset              -> API_CONFIGURED=false, API_BASE_URL=''
 *    Backend-dependent features must check API_CONFIGURED (or call
 *    assertApiConfigured) and surface a clear error instead of calling
 *    same-origin /api/v1.
 * The AI service (Gemini tutor / course generation / payment-signature check)
 * is configured separately via VITE_AI_API_URL with the same rules.
 */

const env: Record<string, string | undefined> =
  typeof import.meta !== 'undefined' && import.meta.env ? (import.meta.env as any) : {};
const IS_PROD = Boolean((env as any).PROD);

export class ApiNotConfiguredError extends Error {
  constructor(service = 'Backend API') {
    super(
      `${service} is not configured for this deployment. ` +
        'Set the required VITE_* environment variable in Vercel and redeploy.'
    );
    this.name = 'ApiNotConfiguredError';
  }
}

const trim = (v?: string) => (v && v.trim() ? v.trim().replace(/\/+$/, '') : '');

const rawApiUrl = trim(env.VITE_API_URL || env.VITE_BACKEND_URL);
export const API_CONFIGURED = Boolean(rawApiUrl) || !IS_PROD;
const apiBaseRaw = rawApiUrl || (IS_PROD ? '' : 'http://localhost:8080/api');
export const API_BASE_URL = !apiBaseRaw
  ? ''
  : apiBaseRaw.endsWith('/api/v1')
    ? apiBaseRaw
    : apiBaseRaw.endsWith('/api')
      ? `${apiBaseRaw}/v1`
      : `${apiBaseRaw}/api/v1`;

const rawAiUrl = trim(env.VITE_AI_API_URL);
// Public production AI service (not a secret): default so course AI,
// payment-signature verify and coupon validate keep working even when
// VITE_AI_API_URL was not set in Vercel. Env still overrides. This base
// intentionally stays on the original backend, which holds the
// Gemini/Firebase/Razorpay environment for those features.
export const DEFAULT_AI_API_URL = 'https://lms-platform-qhkw.onrender.com';
export const AI_API_CONFIGURED = true;
export const AI_API_BASE_URL = rawAiUrl || (IS_PROD ? DEFAULT_AI_API_URL : 'http://localhost:8000');

// AI Tutor + AI Assistant only: own LLM/RAG backend (no secrets needed).
// Separate env name so a stale VITE_AI_API_URL pointing at the old backend
// cannot defeat the tutor switch; production defaults to the new service.
const rawAiTutorUrl = trim(env.VITE_AI_TUTOR_API_URL);
export const DEFAULT_AI_TUTOR_API_URL = 'https://kaizenq-ai-tutor.onrender.com';
export const AI_TUTOR_API_BASE_URL =
  rawAiTutorUrl || (IS_PROD ? DEFAULT_AI_TUTOR_API_URL : 'http://localhost:8000');

if (IS_PROD && !rawApiUrl) {
  console.error(
    '[KaizenQ] VITE_API_URL is not set in this production build. ' +
      'Backend API features (enrollments, payments, certificates) are disabled until it is configured in Vercel.'
  );
}


export function assertApiConfigured(): void {
  if (!API_CONFIGURED) throw new ApiNotConfiguredError('Backend API (VITE_API_URL)');
}

export function assertAiConfigured(): void {
  if (!AI_API_CONFIGURED) throw new ApiNotConfiguredError('AI service (VITE_AI_API_URL)');
}

/** Throws if a response is not JSON (e.g. the SPA HTML shell from a bad API base). */
export function ensureJsonResponse(res: Response, service = 'Backend API'): void {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error(
      `${service} returned a non-JSON response (${res.status}, ${ct || 'no content-type'}). ` +
        'The API base URL is probably misconfigured.'
    );
  }
}

export const buildApiUrl = (endpoint: string): string => {
  assertApiConfigured();
  const cleanEndpoint = endpoint.trim().replace(/^\/+/, '');
  return `${API_BASE_URL}/${cleanEndpoint}`;
};

export default {
  API_BASE_URL,
  API_CONFIGURED,
  AI_API_BASE_URL,
  AI_API_CONFIGURED,
  AI_TUTOR_API_BASE_URL,
  DEFAULT_AI_TUTOR_API_URL,
  buildApiUrl,
  assertApiConfigured,
  assertAiConfigured,
  ensureJsonResponse,
};
