/**
 * POST /api/email/enrollment-confirmation
 * Sends the student a one-time "meeru oka course enroll ayyaru" confirmation
 * email with lifetime-access details and the open-course link.
 *
 * Auth: Firebase ID token (Bearer). The enrollment must belong to the caller.
 * Dedupe: email_queue/enrollment_<enrollmentId> — sent/queued exactly once.
 * If RESEND_API_KEY is not set, the mail is queued (status: pending) instead
 * of being lost; set the env vars below in Vercel to enable sending:
 *   RESEND_API_KEY            - Resend API key (required to actually send)
 *   CERTIFICATE_FROM_EMAIL    - optional sender, e.g. KaizenQ <hello@kaizenq.in>
 *                               (defaults to Resend onboarding sender)
 *   FIREBASE_SERVICE_ACCOUNT_JSON - already used by certificate/reminder APIs
 *   SUPPORT_EMAIL             - optional, shown in the email footer
 */
import { getAdmin, verifyBearerToken } from '../_lib/certificate.js';
import { emailShell, emailButton, emailParagraph, escapeHtml } from '../_lib/email.js';

export function buildEnrollmentEmail({ studentName, courseTitle, courseSlug }) {
  const courseUrl = courseSlug
    ? `https://kaizenq.in/dashboard/course/${encodeURIComponent(courseSlug)}?mode=learn`
    : 'https://kaizenq.in/dashboard';
  const support = process.env.SUPPORT_EMAIL || 'support@kaizenq.in';
  const bodyHtml =
    emailParagraph(`Namaste <strong>${escapeHtml(studentName)}</strong>,`)
    + emailParagraph(
        `Meeru oka course enroll ayyaru:<br><strong style="color:#0a1a3f;font-size:18px;">${escapeHtml(courseTitle)}</strong>`
      )
    + emailParagraph(
        'You have successfully enrolled on <strong>KaizenQ</strong>. '
        + 'This course is yours with <strong>lifetime access</strong> — '
        + 'no expiry, and you will never be asked to enroll or pay for this course again.'
      )
    + emailButton(courseUrl, 'Open Your Course')
    + emailParagraph(`Need help? Contact us at <a href="mailto:${escapeHtml(support)}">${escapeHtml(support)}</a>.`);
  return {
    subject: `Enrolled successfully: ${courseTitle} — Lifetime Access | KaizenQ`,
    html: emailShell({
      preheader: `Meeru ${courseTitle} enroll ayyaru. Lifetime access activated.`,
      heading: 'Course Enrolled Successfully',
      bodyHtml,
    }),
    text: [
      `Namaste ${studentName},`,
      '',
      `Meeru oka course enroll ayyaru: ${courseTitle}`,
      'You have lifetime access to this course on KaizenQ — no expiry, never pay again for this course.',
      '',
      `Open your course: ${courseUrl}`,
      `Support: ${support}`,
    ].join('\n'),
  };
}

export default async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }
  try {
    const decoded = await verifyBearerToken(req);
    const uid = decoded.uid;
    const email = String(decoded.email || '').toLowerCase().trim();
    if (!email) return res.status(400).json({ success: false, error: 'Account has no email' });

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const enrollmentId = String(body.enrollmentId || '').slice(0, 200);
    const courseTitle = String(body.courseTitle || 'KaizenQ course').slice(0, 200);
    const courseSlug = String(body.courseSlug || body.courseId || '').slice(0, 200);
    const studentName = String(body.studentName || decoded.name || email.split('@')[0]).slice(0, 120);
    if (!enrollmentId.startsWith(`${uid}_`)) {
      return res.status(403).json({ success: false, error: 'Enrollment does not belong to caller' });
    }

    const db = getAdmin().firestore();
    const enrollmentSnap = await db.collection('enrollments').doc(enrollmentId).get();
    if (!enrollmentSnap.exists || String(enrollmentSnap.data()?.user_id || '') !== uid) {
      return res.status(404).json({ success: false, error: 'Enrollment not found' });
    }

    // Dedupe: exactly one confirmation per enrollment, ever.
    const queueRef = db.collection('email_queue').doc(`enrollment_${enrollmentId}`);
    const existing = await queueRef.get();
    if (existing.exists && ['sent', 'pending'].includes(String(existing.data()?.status || ''))) {
      return res.status(200).json({ success: true, deduped: true, status: existing.data().status });
    }

    const mail = buildEnrollmentEmail({ studentName, courseTitle, courseSlug });
    const base = {
      type: 'enrollment_confirmation',
      enrollment_id: enrollmentId,
      user_id: uid,
      to: email,
      subject: mail.subject,
      course_title: courseTitle,
      lifetime_access: true,
      created_at: new Date().toISOString(),
    };

    if (!process.env.RESEND_API_KEY) {
      await queueRef.set({ ...base, status: 'pending', reason: 'RESEND_API_KEY not set' });
      return res.status(200).json({ success: true, queued: true, skipped: 'RESEND_API_KEY not set' });
    }

    const mailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.CERTIFICATE_FROM_EMAIL || 'KaizenQ <onboarding@resend.dev>',
        to: [email],
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      }),
    });
    if (!mailRes.ok) {
      await queueRef.set({ ...base, status: 'pending', reason: `Resend HTTP ${mailRes.status}` });
      return res.status(200).json({ success: true, queued: true, reason: `Resend HTTP ${mailRes.status}` });
    }
    await queueRef.set({ ...base, status: 'sent', sent_at: new Date().toISOString() });
    return res.status(200).json({ success: true, sent: true });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      success: false,
      error: err.message || 'Enrollment confirmation email failed',
    });
  }
};
