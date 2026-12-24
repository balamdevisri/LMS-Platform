/**
 * GET/POST /api/reminders/progress-reminders
 * Daily Vercel Cron (frontend/vercel.json): students who started a course
 * (1-99% progress) but have not returned for 3+ days get ONE gentle
 * "continue your course" email, at most once every 7 days per enrollment.
 * Stops automatically at 100% / completed / cancelled.
 *
 * Zero-cost: Vercel Cron (daily fits the Hobby plan) + Resend free tier.
 * Required env (Vercel project settings):
 *   CRON_SECRET              - Vercel Cron sends it as Bearer token; the
 *                              endpoint fails closed (503) when unset.
 *   RESEND_API_KEY           - without it, no email is sent (reported).
 *   CERTIFICATE_FROM_EMAIL   - optional sender, e.g. KaizenQ <certs@kaizenq.in>
 *                              (defaults to Resend onboarding sender).
 *   FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_PROJECT_ID/CLIENT_EMAIL/
 *                              PRIVATE_KEY) - already used by certificate API.
 * Optional: REMINDER_BATCH_LIMIT (default 50, max 100 sends per run).
 */
import { getAdmin } from '../_lib/certificate.js';
import { emailShell, emailButton, emailParagraph, emailProgressBar, escapeHtml } from '../_lib/email.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const INACTIVE_AFTER_MS = 3 * DAY_MS;
const REMIND_EVERY_MS = 7 * DAY_MS;

function toTime(value) {
  if (!value) return NaN;
  if (typeof value.toDate === 'function') return value.toDate().getTime();
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : NaN;
}

function progressOf(row) {
  const n = Number(row.progress ?? row.progressPercentage ?? row.progress_percentage);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 0;
}

/** Pure eligibility check, exported for tests. */
export function isReminderDue(row, now = Date.now()) {
  const progress = progressOf(row);
  if (progress < 1 || progress > 99) return false;
  if (row.completed === true) return false;
  const status = String(row.status || '').toLowerCase();
  if (status === 'completed' || status === 'cancelled' || status === 'canceled') return false;
  const activityTimes = [
    row.progress_updated_at, row.updated_at, row.last_accessed, row.enrolled_at,
  ].map(toTime).filter(Number.isFinite);
  const lastActivity = activityTimes.length ? Math.max(...activityTimes) : NaN;
  // No activity timestamp = cannot prove 3 days inactive, so do not mail.
  if (!Number.isFinite(lastActivity) || now - lastActivity < INACTIVE_AFTER_MS) return false;
  const lastReminder = toTime(row.last_reminder_at);
  if (Number.isFinite(lastReminder) && now - lastReminder < REMIND_EVERY_MS) return false;
  return true;
}

export function buildReminderEmail({ studentName, courseTitle, progress, courseSlug }) {
  const continueUrl = courseSlug
    ? `https://kaizenq.in/course/${encodeURIComponent(courseSlug)}`
    : 'https://kaizenq.in/dashboard';
  const bodyHtml =
    emailParagraph(`Hi <strong>${escapeHtml(studentName)}</strong>,`)
    + emailParagraph(
        `You left <strong style="color:#0a1a3f;">${escapeHtml(courseTitle)}</strong> in the middle. `
        + `Your progress is saved exactly where you stopped &mdash; pick it up in one tap and keep going.`
      )
    + emailProgressBar(progress)
    + `<div style="margin:22px 0 8px;">${emailButton(continueUrl, 'Continue Learning')}</div>`
    + emailParagraph('Small steps daily finish courses. Your certificate is waiting at 100%.');
  return {
    subject: `Continue ${courseTitle} - you are at ${progress}%`,
    html: emailShell({
      preheader: `You are ${progress}% through ${courseTitle}. Continue where you left off.`,
      heading: 'Your Course Is Waiting',
      bodyHtml,
    }),
    text: `Hi ${studentName},\n\nYou are ${progress}% through ${courseTitle} on KaizenQ and your progress is saved where you left off.\nContinue learning: ${continueUrl}\n\nSmall steps daily finish courses. Your certificate is waiting at 100%.`,
  };
}

export default async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  // Fail closed: only Vercel Cron (Bearer CRON_SECRET) may trigger mail.
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return res.status(503).json({ success: false, error: 'CRON_SECRET is not set' });
  }
  const header = req.headers.authorization || req.headers.Authorization || '';
  if (header !== `Bearer ${secret}`) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  if (!process.env.RESEND_API_KEY) {
    return res.status(200).json({ success: true, sent: 0, skipped: 'RESEND_API_KEY not set' });
  }

  try {
    const db = getAdmin().firestore();
    const batchLimit = Math.min(100, Math.max(1, Number(process.env.REMINDER_BATCH_LIMIT) || 50));
    const now = Date.now();

    // In-progress enrollments only; eligibility (3 days inactive, 7-day
    // anti-spam, not completed) is checked per row below.
    const snap = await db.collection('enrollments')
      .where('progress', '>=', 1)
      .where('progress', '<=', 99)
      .limit(500)
      .get();

    let sent = 0;
    let due = 0;
    let skippedNoEmail = 0;
    const errors = [];

    for (const docSnap of snap.docs) {
      if (sent >= batchLimit) break;
      const row = docSnap.data() || {};
      if (!isReminderDue(row, now)) continue;
      due += 1;

      let email = row.user_email || row.student_email || row.email || '';
      let studentName = row.student_name || row.user_name || row.name || '';
      if ((!email || !studentName) && row.user_id) {
        try {
          const profile = await db.collection('profiles').doc(String(row.user_id)).get();
          if (profile.exists) {
            const p = profile.data() || {};
            email = email || p.email || '';
            studentName = studentName || p.name || p.displayName || p.fullName || '';
          }
        } catch { /* profile is best-effort */ }
      }
      if (!email || !String(email).includes('@')) {
        skippedNoEmail += 1;
        continue;
      }
      studentName = studentName || String(email).split('@')[0];
      const courseTitle = row.course_title || row.courseTitle || 'your KaizenQ course';
      const progress = progressOf(row);
      const mail = buildReminderEmail({
        studentName,
        courseTitle,
        progress,
        courseSlug: row.course_slug || row.course_id || '',
      });

      try {
        const mailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: process.env.CERTIFICATE_FROM_EMAIL || 'KaizenQ <onboarding@resend.dev>',
            to: [String(email).toLowerCase().trim()],
            subject: mail.subject,
            html: mail.html,
            text: mail.text,
          }),
        });
        if (!mailRes.ok) {
          errors.push(`${docSnap.id}: Resend HTTP ${mailRes.status}`);
          continue;
        }
        // Anti-spam stamp only after a successful send.
        await docSnap.ref.update({
          last_reminder_at: new Date(now).toISOString(),
          reminder_count: (Number(row.reminder_count) || 0) + 1,
        });
        sent += 1;
      } catch (e) {
        errors.push(`${docSnap.id}: ${String((e && e.message) || e)}`);
      }
    }

    return res.status(200).json({
      success: true,
      scanned: snap.size,
      due,
      sent,
      skippedNoEmail,
      errors: errors.slice(0, 10),
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      error: err.message || 'Progress reminder run failed',
    });
  }
};
