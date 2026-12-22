const DEFAULT_ADMIN_EMAILS = ['admin@gmail.com'];

/**
 * Checks whether an email belongs to an explicitly allowlisted admin account.
 * Only admin@gmail.com is admin; VITE_ADMIN_EMAILS can add more if set.
 */
export function isAdminUserEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const env = import.meta.env as Record<string, string | undefined>;
  const extraEmails = (env.VITE_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return DEFAULT_ADMIN_EMAILS.includes(normalized) || extraEmails.includes(normalized);
}
