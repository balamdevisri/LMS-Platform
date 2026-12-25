/**
 * POST /api/coupons/validate
 * Secure server-side coupon validation using Firebase Admin SDK.
 *
 * Why this exists:
 * Firestore Security Rules keep `allow list: if isAdmin();` on `/coupons` so
 * students can never enumerate or modify coupon codes. Students validate a
 * single submitted code here with a verified Firebase ID token.
 */
import { getAdmin, verifyBearerToken } from '../_lib/firebaseAdmin.js';
import {
  evaluateCoupon,
  getField,
  isCompletedPaymentStatus,
  normalizeCode,
} from '../_lib/couponRules.js';

async function findCouponByCode(db, code) {
  // 1. Fast exact match on `code`
  const exactSnap = await db.collection('coupons').where('code', '==', code).limit(10).get();
  if (!exactSnap.empty) {
    const ranked = exactSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const aScore = (a.is_archived !== true ? 2 : 0) + (a.is_active !== false && a.active !== false ? 1 : 0);
        const bScore = (b.is_archived !== true ? 2 : 0) + (b.is_active !== false && b.active !== false ? 1 : 0);
        return bScore - aScore;
      });
    return ranked[0];
  }

  // 2. Direct document ID lookup (supports code-keyed coupons)
  const directSnap = await db.collection('coupons').doc(code).get();
  if (directSnap.exists) {
    return { id: directSnap.id, ...directSnap.data() };
  }

  // 3. Legacy fallback: case-insensitive / whitespace-trimmed scan on server only
  const allSnap = await db.collection('coupons').get();
  const matches = allSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((row) => normalizeCode(row.code) === code);

  if (matches.length === 0) return null;
  matches.sort((a, b) => {
    const aScore = (a.is_archived !== true ? 2 : 0) + (a.is_active !== false && a.active !== false ? 1 : 0);
    const bScore = (b.is_archived !== true ? 2 : 0) + (b.is_active !== false && b.active !== false ? 1 : 0);
    return bScore - aScore;
  });
  return matches[0];
}

export default async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, valid: false, error: 'Method not allowed' });
  }

  try {
    const decoded = await verifyBearerToken(req);
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const code = normalizeCode(body.couponCode);
    const courseId = String(body.courseId || '').trim();
    const coursePrice = Math.max(0, Number(body.coursePrice ?? 0) || 0);

    if (!code) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: 'Please enter a coupon code',
        error: 'Please enter a coupon code',
      });
    }

    const db = getAdmin().firestore();
    const row = await findCouponByCode(db, code);
    if (!row) {
      return res.status(200).json({
        success: false,
        valid: false,
        message: 'Invalid or inactive coupon code',
        error: 'Invalid or inactive coupon code',
      });
    }

    let userUsageCount = 0;
    const rawPerUserLimit = getField(row, 'per_user_limit', 'perUserLimit', null);
    const perUserLimit =
      rawPerUserLimit !== null && rawPerUserLimit !== undefined && rawPerUserLimit !== ''
        ? Number(rawPerUserLimit)
        : null;

    if (perUserLimit !== null && Number.isFinite(perUserLimit) && perUserLimit > 0) {
      const paymentsSnap = await db.collection('payments').where('user_id', '==', decoded.uid).get();
      userUsageCount = paymentsSnap.docs.reduce((count, docSnap) => {
        const p = docSnap.data() || {};
        const usedCode = normalizeCode(p.coupon_code || p.couponCode);
        if (usedCode === code && isCompletedPaymentStatus(p.status)) {
          return count + 1;
        }
        return count;
      }, 0);
    }

    const result = evaluateCoupon(row, { courseId, coursePrice, userUsageCount });
    return res.status(200).json(result);
  } catch (err) {
    const status = err?.statusCode || 500;
    return res.status(status).json({
      success: false,
      valid: false,
      error: err?.message || 'Failed to validate coupon',
      message: err?.message || 'Failed to validate coupon',
    });
  }
};
