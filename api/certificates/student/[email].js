'use strict';
/**
 * GET /api/certificates/student/:email
 * Frontend contract (Dashboard.tsx): returns { success, data: [...] }.
 * Token owner can only list their own certificates (admins any).
 */
const { getAdmin, verifyBearerToken } = require('../../_lib/certificate');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ success: false, error: 'Method not allowed' });
  try {
    const decoded = await verifyBearerToken(req);
    const email = decodeURIComponent(String((req.query && req.query.email) || ''));
    const db = getAdmin().firestore();
    if (String(decoded.email || '').toLowerCase() !== email.toLowerCase()) {
      const profile = await db.collection('profiles').doc(decoded.uid).get();
      if (!(profile.exists && profile.data().role === 'admin')) {
        return res.status(403).json({ success: false, error: 'You can only view your own certificates' });
      }
    }
    const snap = await db.collection('certificates').where('studentEmail', '==', email).get();
    const data = snap.docs.map((d) => {
      const c = d.data();
      if (!c.certificateId) return null;
      return {
        ...c,
        pdfUrl: `/api/certificates/download?certificateId=${encodeURIComponent(c.certificateId)}`,
        googleDriveLink: `/api/certificates/download?certificateId=${encodeURIComponent(c.certificateId)}`,
      };
    }).filter(Boolean);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ success: false, error: err.message || 'Failed to list certificates' });
  }
};
