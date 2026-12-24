'use strict';
/**
 * POST /api/certificates/complete-and-deliver
 * Frontend contract (Dashboard.tsx): Authorization: Bearer <Firebase ID token>,
 * body { studentId, studentName, studentEmail, courseId, courseTitle,
 *        completionPercentage, instructorName, courseDuration, modulesCount,
 *        verificationId, forceRegenerate }
 * Response: { success, certificateId, googleDriveLink, pdfUrl, emailSent }
 *
 * Server verifies the token, confirms the enrollment is 100% complete in
 * Firestore (client-sent percentage alone is never trusted when an enrollment
 * record exists), then issues the certificate idempotently: one certificate
 * per student+course, unique ID KQ-YYYY-XXXX from a Firestore counter.
 */
const { formatCertificateId, generateCertificatePdf, getAdmin, verifyBearerToken, sendCertificateEmail } = require('../_lib/certificate');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'Method not allowed' });
  try {
    const decoded = await verifyBearerToken(req);
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const courseId = String(body.courseId || '');
    if (!courseId) return res.status(400).json({ success: false, error: 'courseId is required' });

    const db = getAdmin().firestore();
    const uid = decoded.uid;
    const studentEmail = decoded.email || body.studentEmail || '';
    const studentName = body.studentName || decoded.name || 'Student';

    // --- Confirm enrollment + completion from Firestore (source of truth) ---
    let enrollment = null;
    const direct = await db.collection('enrollments').doc(`${uid}_${courseId}`).get();
    if (direct.exists) enrollment = direct.data();
    if (!enrollment) {
      const snap = await db.collection('enrollments').where('user_id', '==', uid).get();
      const hit = snap.docs.map((d) => d.data()).find((r) => String(r.course_id) === courseId || String(r.course_slug) === courseId);
      enrollment = hit || null;
    }
    if (!enrollment) {
      return res.status(403).json({ success: false, error: 'No enrollment found for this course' });
    }
    const progress = Number(
      enrollment.progress ?? enrollment.progressPercentage ?? enrollment.progress_percent ?? 0
    );
    const completedFlag = enrollment.completed === true || String(enrollment.status || '').toLowerCase() === 'completed';
    if (!completedFlag && progress < 100) {
      return res.status(403).json({
        success: false,
        error: `Course is not 100% complete yet (server progress: ${progress}%)`,
      });
    }

    const courseTitle = enrollment.course_title || body.courseTitle || 'Course';
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');

    // --- Idempotent issuance: deterministic doc id per student+course ---
    const certDocRef = db.collection('certificates').doc(`${uid}_${courseId}`);
    let certificateId;
    let alreadyIssued = false;
    await db.runTransaction(async (tx) => {
      const existing = await tx.get(certDocRef);
      if (existing.exists && existing.data().certificateId) {
        certificateId = existing.data().certificateId;
        alreadyIssued = true;
        return;
      }
      const counterRef = db.collection('counters').doc(`certificates_${now.getFullYear()}`);
      const counter = await tx.get(counterRef);
      const seq = (counter.exists ? Number(counter.data().seq || 0) : 0) + 1;
      certificateId = formatCertificateId(now.getFullYear(), seq);
      tx.set(counterRef, { seq, updatedAt: now.toISOString() }, { merge: true });
      tx.set(certDocRef, {
        certificateId,
        verificationId: certificateId,
        studentId: uid,
        user_id: uid,
        studentName,
        studentEmail,
        courseId,
        courseTitle,
        courseName: courseTitle,
        instructorName: body.instructorName || 'Shaivika Groups Board',
        courseDuration: body.courseDuration || '',
        modulesCount: body.modulesCount || null,
        completionDate: dateStr,
        issueDate: now.toISOString(),
        status: 'issued',
      });
    });

    const pdfBytes = await generateCertificatePdf({ studentName, courseTitle, date: dateStr, certificateId });

    // Email only on first issuance (or explicit forceRegenerate), and only
    // when RESEND_API_KEY is configured; never block issuance on email.
    let email = { sent: false, reason: 'already issued' };
    if ((!alreadyIssued || body.forceRegenerate) && studentEmail) {
      try {
        email = await sendCertificateEmail({ to: studentEmail, studentName, courseTitle, certificateId, pdfBytes });
      } catch (e) {
        email = { sent: false, reason: String(e && e.message || e) };
      }
    }

    const downloadUrl = `/api/certificates/download?certificateId=${encodeURIComponent(certificateId)}`;
    return res.status(200).json({
      success: true,
      certificateId,
      verificationId: certificateId,
      googleDriveLink: downloadUrl,
      pdfUrl: downloadUrl,
      emailSent: email.sent,
      alreadyIssued,
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, error: err.message || 'Certificate generation failed' });
  }
};
