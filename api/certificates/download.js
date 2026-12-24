'use strict';
/**
 * GET /api/certificates/download?certificateId=KQ-2026-0001
 * Requires Authorization: Bearer <Firebase ID token> of the certificate
 * owner (or an admin profile). Regenerates the PDF from the master template
 * on every download, so no storage cost.
 */
const { generateCertificatePdf, getAdmin, verifyBearerToken } = require('../_lib/certificate');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ success: false, error: 'Method not allowed' });
  try {
    const decoded = await verifyBearerToken(req);
    const certificateId = String((req.query && req.query.certificateId) || '');
    if (!certificateId) return res.status(400).json({ success: false, error: 'certificateId is required' });

    const db = getAdmin().firestore();
    const snap = await db.collection('certificates').where('certificateId', '==', certificateId).limit(1).get();
    if (snap.empty) return res.status(404).json({ success: false, error: 'Certificate not found' });
    const cert = snap.docs[0].data();

    const isOwner = cert.studentId === decoded.uid || cert.user_id === decoded.uid;
    let isAdmin = false;
    if (!isOwner) {
      const profile = await db.collection('profiles').doc(decoded.uid).get();
      isAdmin = profile.exists && profile.data().role === 'admin';
    }
    if (!isOwner && !isAdmin) return res.status(403).json({ success: false, error: 'Not your certificate' });

    const pdfBytes = await generateCertificatePdf({
      studentName: cert.studentName,
      courseTitle: cert.courseTitle || cert.courseName,
      date: cert.completionDate || '',
      certificateId,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="KaizenQ-Certificate-${certificateId}.pdf"`);
    return res.status(200).send(Buffer.from(pdfBytes));
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, error: err.message || 'Download failed' });
  }
};
