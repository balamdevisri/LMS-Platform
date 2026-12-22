const DEFAULT_ADMIN_EMAILS = [
  'admin@gmail.com',
  'admin@kaizenq.in',
  'kaizenqlms@gmail.com',
  'kh2kgaming@gmail.com',
  'bhanuprakashachari5092@gmail.com',
  'shaivikagroups@gmail.com',
];

/**
 * Checks whether an email belongs to an explicitly allowlisted admin account.
 * Avoids substring matching on email addresses to prevent privilege escalation.
 */
export function isAdminUserEmail(email?: string | null): boolean {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return false;

  const env =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env as Record<string, string | undefined>)
      : {};
  const extraRaw = env.VITE_ADMIN_EMAILS || '';
  const extraEmails = extraRaw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return DEFAULT_ADMIN_EMAILS.includes(normalized) || extraEmails.includes(normalized);
}
