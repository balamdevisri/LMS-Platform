import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCoupon } from '../api/_lib/couponRules.js';

const NOW = Date.parse('2026-12-25T10:00:00.000Z');

const baseCoupon = {
  id: 'cpn_test_1',
  code: 'SAVE10',
  discount_type: 'percentage',
  discount_value: 10,
  max_discount_amount: null,
  min_purchase_amount: 0,
  applicable_courses: [],
  max_uses: 100,
  used_count: 0,
  per_user_limit: 1,
  is_active: true,
  is_archived: false,
  active: true,
  start_date: '2026-12-01T00:00:00.000Z',
  expires_at: '2027-01-31T23:59:59.000Z',
  version: 1,
};

test('1 & 2 & 3. active 10% coupon applies and calculates discount accurately', () => {
  const res = evaluateCoupon(baseCoupon, { courseId: 'react-js', coursePrice: 499, userUsageCount: 0, nowMs: NOW });
  assert.equal(res.success, true);
  assert.equal(res.valid, true);
  assert.equal(res.code, 'SAVE10');
  assert.equal(res.discountType, 'percentage');
  assert.equal(res.discountValue, 10);
  assert.equal(res.discountAmount, 50);
  assert.equal(res.finalPrice, 449);
});

test('percentage discount respects max_discount_amount cap', () => {
  const res = evaluateCoupon(
    { ...baseCoupon, discount_value: 50, max_discount_amount: 100 },
    { courseId: 'react-js', coursePrice: 1000, userUsageCount: 0, nowMs: NOW }
  );
  assert.equal(res.valid, true);
  assert.equal(res.discountAmount, 100);
  assert.equal(res.finalPrice, 900);
});

test('fixed discount clamps to course price', () => {
  const res = evaluateCoupon(
    { ...baseCoupon, discount_type: 'fixed', discount_value: 500 },
    { courseId: 'react-js', coursePrice: 299, userUsageCount: 0, nowMs: NOW }
  );
  assert.equal(res.valid, true);
  assert.equal(res.discountAmount, 299);
  assert.equal(res.finalPrice, 0);
});

test('4. inactive coupon is rejected', () => {
  const r1 = evaluateCoupon({ ...baseCoupon, is_active: false }, { courseId: 'c1', coursePrice: 500, nowMs: NOW });
  const r2 = evaluateCoupon({ ...baseCoupon, active: false }, { courseId: 'c1', coursePrice: 500, nowMs: NOW });
  assert.equal(r1.valid, false);
  assert.match(r1.message, /inactive/i);
  assert.equal(r2.valid, false);
  assert.match(r2.message, /inactive/i);
});

test('archived coupon is rejected', () => {
  const res = evaluateCoupon({ ...baseCoupon, is_archived: true }, { courseId: 'c1', coursePrice: 500, nowMs: NOW });
  assert.equal(res.valid, false);
});

test('5. expired coupon and not-yet-started coupon are rejected', () => {
  const expired = evaluateCoupon(
    { ...baseCoupon, expires_at: '2026-12-24T23:59:59.000Z' },
    { courseId: 'c1', coursePrice: 500, nowMs: NOW }
  );
  assert.equal(expired.valid, false);
  assert.match(expired.message, /expired/i);

  const scheduled = evaluateCoupon(
    { ...baseCoupon, start_date: '2027-01-01T00:00:00.000Z' },
    { courseId: 'c1', coursePrice: 500, nowMs: NOW }
  );
  assert.equal(scheduled.valid, false);
  assert.match(scheduled.message, /not active yet/i);
});

test('6. missing/invalid coupon is rejected', () => {
  assert.equal(evaluateCoupon(null, { courseId: 'c1', coursePrice: 500, nowMs: NOW }).valid, false);
  assert.equal(
    evaluateCoupon({ ...baseCoupon, discount_value: 0 }, { courseId: 'c1', coursePrice: 500, nowMs: NOW }).valid,
    false
  );
  assert.equal(
    evaluateCoupon({ ...baseCoupon, discount_value: 150 }, { courseId: 'c1', coursePrice: 500, nowMs: NOW }).valid,
    false
  );
});

test('7. total usage limit, per-user limit, min purchase, and course scope are enforced', () => {
  const totalHit = evaluateCoupon(
    { ...baseCoupon, max_uses: 5, used_count: 5 },
    { courseId: 'c1', coursePrice: 500, userUsageCount: 0, nowMs: NOW }
  );
  assert.equal(totalHit.valid, false);
  assert.match(totalHit.message, /usage limit/i);

  const userHit = evaluateCoupon(
    { ...baseCoupon, per_user_limit: 1 },
    { courseId: 'c1', coursePrice: 500, userUsageCount: 1, nowMs: NOW }
  );
  assert.equal(userHit.valid, false);
  assert.match(userHit.message, /maximum number of times/i);

  const minFail = evaluateCoupon(
    { ...baseCoupon, min_purchase_amount: 999 },
    { courseId: 'c1', coursePrice: 499, userUsageCount: 0, nowMs: NOW }
  );
  assert.equal(minFail.valid, false);
  assert.match(minFail.message, /Minimum purchase/i);

  const wrongCourse = evaluateCoupon(
    { ...baseCoupon, applicable_courses: ['course-a'] },
    { courseId: 'course-b', coursePrice: 500, userUsageCount: 0, nowMs: NOW }
  );
  assert.equal(wrongCourse.valid, false);
  assert.match(wrongCourse.message, /not valid for this course/i);
});

test('supports Firestore Timestamp-like dates and normalizes code casing', () => {
  const res = evaluateCoupon(
    {
      ...baseCoupon,
      code: '  save10 ',
      start_date: { toMillis: () => Date.parse('2026-12-01T00:00:00.000Z') },
      expires_at: { _seconds: Math.floor(Date.parse('2027-01-01T00:00:00.000Z') / 1000) },
    },
    { courseId: 'c1', coursePrice: 500, userUsageCount: 0, nowMs: NOW }
  );
  assert.equal(res.valid, true);
  assert.equal(res.code, 'SAVE10');
});
