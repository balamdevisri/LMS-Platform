/**
 * KaizenQ LMS certificate automation core (zero-cost, Vercel serverless).
 * One master template for every course: student, course, date, certificate
 * ID and QR verification are filled automatically.
 *
 * Secrets come only from environment variables (never hardcode):
 *   FIREBASE_SERVICE_ACCOUNT_JSON  - full service-account JSON (preferred), or
 *   FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 *   RESEND_API_KEY                 - optional; email is skipped without it
 *   CERTIFICATE_FROM_EMAIL         - optional sender, e.g. KaizenQ <certs@kaizenq.in>
 */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import * as assets from './certificateAssets.js';
import admin from 'firebase-admin';
import { emailShell, emailButton, emailParagraph, emailProgressBar, escapeHtml } from './email.js';

const NAVY = rgb(10 / 255, 26 / 255, 63 / 255);
const NAVY2 = rgb(16 / 255, 42 / 255, 110 / 255);
const GOLD = rgb(193 / 255, 145 / 255, 44 / 255);
const GOLD_L = rgb(222 / 255, 184 / 255, 96 / 255);
const CREAM = rgb(253 / 255, 251 / 255, 244 / 255);
const GREY = rgb(74 / 255, 80 / 255, 92 / 255);
const WHITE = rgb(1, 1, 1);

function formatCertificateId(year, seq) {
  return `KQ-${year}-${String(seq).padStart(4, '0')}`;
}

// pdf-lib standard fonts only support WinAnsi; strip anything else so a
// Telugu/emoji name can never crash PDF generation after issuance.
function sanitizePdfText(value, fallback = '') {
  const cleaned = String(value ?? '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  return cleaned || fallback;
}

function verifyUrl(certificateId) {
  return `https://kaizenq.in/verify-certificate/${certificateId}`;
}

/** Fit text into maxWidth by shrinking the font size. */
function fitSize(font, text, startSize, maxWidth, minSize = 12) {
  let size = startSize;
  while (size > minSize && font.widthOfTextAtSize(text, size) > maxWidth) size -= 1;
  return size;
}

function centered(page, font, text, y, size, color, spacing = 0) {
  const width = font.widthOfTextAtSize(text, size) + spacing * Math.max(0, text.length - 1);
  let x = (page.getWidth() - width) / 2;
  if (!spacing) {
    page.drawText(text, { x, y, size, font, color });
    return;
  }
  for (const ch of text) {
    page.drawText(ch, { x, y, size, font, color });
    x += font.widthOfTextAtSize(ch, size) + spacing;
  }
}

/**
 * Generate the master-template certificate PDF.
 * @returns {Promise<Uint8Array>}
 */
async function generateCertificatePdf({ studentName, courseTitle, date, certificateId }) {
  const doc = await PDFDocument.create();
  const W = 841.89; // A4 landscape pt
  const H = 595.28;
  const page = doc.addPage([W, H]);
  const serifB = await doc.embedFont(StandardFonts.TimesRomanBold);
  const serifI = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansB = await doc.embedFont(StandardFonts.HelveticaBold);

  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: CREAM });
  page.drawRectangle({ x: 14, y: 14, width: W - 28, height: H - 28, borderColor: GOLD, borderWidth: 2 });
  page.drawRectangle({ x: 21, y: 21, width: W - 42, height: H - 42, borderColor: GOLD_L, borderWidth: 1 });
  // Navy corner accents
  for (const [x, y, sx, sy] of [[14, H - 14, 1, 1], [W - 14, H - 14, -1, 1], [14, 14, 1, -1], [W - 14, 14, -1, -1]]) {
    page.drawSvgPath(`M 0 0 L ${52 * sx} 0 L 0 ${52 * sy} Z`, { x, y, color: NAVY, borderColor: GOLD, borderWidth: 1.5 });
  }

  // Logos
  const kz = await doc.embedJpg(Buffer.from(assets.KAIZEN_LOGO_JPEG, 'base64'));
  const kzDims = kz.scaleToFit(150, 56);
  page.drawImage(kz, { x: 48, y: H - 42 - kzDims.height, width: kzDims.width, height: kzDims.height });
  const sh = await doc.embedPng(Buffer.from(assets.SHAIVIKA_LOGO_PNG, 'base64'));
  const shDims = sh.scaleToFit(110, 62);
  page.drawImage(sh, { x: W - 48 - shDims.width, y: H - 40 - shDims.height, width: shDims.width, height: shDims.height });

  centered(page, serifB, 'CERTIFICATE', H - 108, 46, NAVY, 4);
  centered(page, serifB, 'OF COMPLETION', H - 140, 25, GOLD, 6);
  centered(page, sans, 'PROUDLY PRESENTED TO', H - 172, 13, GREY, 4);

  const student = sanitizePdfText(studentName, 'Student');
  centered(page, serifI, student, H - 218, fitSize(serifI, student, 38, 560, 18), NAVY);
  page.drawLine({ start: { x: W / 2 - 190, y: H - 232 }, end: { x: W / 2 + 190, y: H - 232 }, thickness: 1.2, color: GOLD });

  centered(page, sans, 'Has successfully completed the', H - 260, 15, GREY);
  const course = sanitizePdfText(courseTitle, 'Course').toUpperCase();
  centered(page, serifB, course, H - 300, fitSize(serifB, course, 34, 700, 16), NAVY);
  centered(page, sans, 'including all modules, hands-on exercises, projects and assessments of this course.', H - 326, 11.5, GREY);
  centered(page, sansB, 'We congratulate you for your dedication and achievement.', H - 350, 13, NAVY2);

  // Bottom left: Bhanu signature
  const sig = await doc.embedPng(Buffer.from(assets.BHANU_SIGNATURE_PNG, 'base64'));
  const sigDims = sig.scaleToFit(210, 72);
  page.drawImage(sig, { x: 168 - sigDims.width / 2, y: 92, width: sigDims.width, height: sigDims.height });
  page.drawLine({ start: { x: 72, y: 88 }, end: { x: 264, y: 88 }, thickness: 1.2, color: GOLD });
  centeredAt(page, sansB, 'R BHANU PRAKASH ACHARI', 168, 72, 11, NAVY);
  centeredAt(page, sans, 'CO-FOUNDER', 168, 56, 10.5, GREY);
  centeredAt(page, sans, 'KAIZENQ', 168, 42, 10.5, GREY);

  // Bottom center: seal + date
  page.drawCircle({ x: W / 2, y: 118, size: 52, color: NAVY, borderColor: GOLD, borderWidth: 2.5 });
  page.drawCircle({ x: W / 2, y: 118, size: 45, borderColor: GOLD_L, borderWidth: 1 });
  centeredAt(page, sansB, 'KAIZENQ', W / 2, 124, 13, GOLD_L);
  centeredAt(page, sansB, 'CERTIFIED', W / 2, 106, 10, GOLD_L);
  centeredAt(page, sansB, sanitizePdfText(date, '-'), W / 2, 50, 14, NAVY);
  centeredAt(page, sans, 'DATE OF COMPLETION', W / 2, 36, 9, GREY);

  // Bottom right: QR + ID
  const qrPng = await QRCode.toBuffer(verifyUrl(certificateId), { type: 'png', width: 360, margin: 1, color: { dark: '#0a1a3f', light: '#ffffff' } });
  const qr = await doc.embedPng(qrPng);
  const qrX = W - 168 - 46;
  page.drawRectangle({ x: qrX - 7, y: 74, width: 106, height: 106, color: WHITE, borderColor: GOLD, borderWidth: 1.2 });
  page.drawImage(qr, { x: qrX, y: 81, width: 92, height: 92 });
  centeredAt(page, sansB, 'VERIFY CERTIFICATE', W - 168, 190, 10.5, GREY);
  centeredAt(page, sansB, `Certificate ID: ${sanitizePdfText(certificateId)}`, W - 168, 56, 10.5, NAVY);
  centeredAt(page, sans, 'Scan QR or visit kaizenq.in', W - 168, 42, 9.5, GREY);

  return doc.save();
}

function centeredAt(page, font, text, cx, y, size, color) {
  page.drawText(text, { x: cx - font.widthOfTextAtSize(text, size) / 2, y, size, font, color });
}

/** Firebase Admin (lazy; env-only credentials). */
let adminApp = null;
function getAdmin() {
  if (adminApp) return adminApp;
  let credential;
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      credential = admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
    } catch {
      const err = new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON. Re-paste the full service-account file in Vercel.');
      err.statusCode = 503;
      throw err;
    }
  } else if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
    credential = admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    });
  } else {
    const err = new Error('Firebase Admin credentials are not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON in Vercel.');
    err.statusCode = 503;
    throw err;
  }
  adminApp = admin.apps.length ? admin.app() : admin.initializeApp({ credential });
  return adminApp;
}

async function verifyBearerToken(req) {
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
    if (e && e.statusCode) throw e; // e.g. 503 credentials not configured
    const err = new Error('Invalid or expired Firebase ID token');
    err.statusCode = 401;
    throw err;
  }
}

/** Attractive, phone-responsive certificate email (HTML + plain-text fallback). */
function buildCertificateEmail({ studentName, courseTitle, certificateId }) {
  const verify = verifyUrl(certificateId);
  const bodyHtml =
    emailParagraph(`Congratulations, <strong>${escapeHtml(studentName)}</strong>!`)
    + emailParagraph(
        `You have successfully completed<br><strong style="color:#0a1a3f;font-size:18px;">${escapeHtml(courseTitle)}</strong><br>on KaizenQ.`
      )
    + emailProgressBar(100)
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0;background-color:#fdfbf4;border:1px solid #deb860;border-radius:12px;">`
    + `<tr><td align="center" style="padding:16px 12px;">`
    + `<div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:2px;color:#8a91a3;">CERTIFICATE ID</div>`
    + `<div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:bold;color:#0a1a3f;margin-top:4px;">${escapeHtml(certificateId)}</div>`
    + `</td></tr></table>`
    + emailParagraph('Your certificate PDF is attached to this email. Keep it safe &mdash; you can also download it anytime from your KaizenQ dashboard.')
    + `<div style="margin:20px 0 8px;">${emailButton(verify, 'Verify Certificate')}</div>`
    + emailParagraph(
        `<a href="https://kaizenq.in/dashboard" target="_blank" style="color:#0a1a3f;font-weight:bold;">Open my dashboard to download</a>`,
      );
  return {
    subject: `Your KaizenQ Certificate - ${courseTitle}`,
    html: emailShell({
      preheader: `You completed ${courseTitle}. Certificate ${certificateId} is attached.`,
      heading: 'Certificate Earned!',
      bodyHtml,
    }),
    text: `Congratulations ${studentName}!\n\nYou have successfully completed ${courseTitle} on KaizenQ.\nCertificate ID: ${certificateId}\nVerify anytime: ${verify}\nDownload from your dashboard: https://kaizenq.in/dashboard\n\nYour certificate PDF is attached.`,
  };
}

/** Send certificate PDF by email via Resend free tier. Skips silently without key. */
async function sendCertificateEmail({ to, studentName, courseTitle, certificateId, pdfBytes }) {
  if (!process.env.RESEND_API_KEY) return { sent: false, reason: 'RESEND_API_KEY not set' };
  const email = buildCertificateEmail({ studentName, courseTitle, certificateId });
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.CERTIFICATE_FROM_EMAIL || 'KaizenQ <onboarding@resend.dev>',
      to: [to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      attachments: [{ filename: `KaizenQ-Certificate-${certificateId}.pdf`, content: Buffer.from(pdfBytes).toString('base64') }],
    }),
  });
  if (!res.ok) return { sent: false, reason: `Resend HTTP ${res.status}` };
  return { sent: true };
}

export {
  formatCertificateId,
  verifyUrl,
  generateCertificatePdf,
  getAdmin,
  verifyBearerToken,
  sendCertificateEmail,
  buildCertificateEmail,
  sanitizePdfText,
};
