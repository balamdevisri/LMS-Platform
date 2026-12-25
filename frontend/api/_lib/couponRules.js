/**
 * Pure coupon normalization, validation, and discount calculation logic.
 * Shared by /api/coupons/validate and unit tests (zero external dependencies).
 */

export function parseDateMs(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.toDate === 'function') return value.toDate().getTime();
  if (typeof value?._seconds === 'number') return value._seconds * 1000;
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  const parsed = Date.parse(String(value));
  return Number.isNaN(parsed) ? null : parsed;
}

export function getField(row, snakeKey, camelKey, fallback = undefined) {
  if (row[snakeKey] !== undefined) return row[snakeKey];
  if (camelKey && row[camelKey] !== undefined) return row[camelKey];
  return fallback;
}

export function normalizeCode(raw) {
  return String(raw ?? '').trim().toUpperCase();
}

export function isCompletedPaymentStatus(status) {
  const s = String(status ?? '').trim().toLowerCase();
  if (!s) return true;
  return !['failed', 'cancelled', 'canceled', 'refunded', 'pending', 'created'].includes(s);
}

export function evaluateCoupon(
  row,
  { courseId = '', coursePrice = 0, userUsageCount = 0, nowMs = Date.now() } = {}
) {
  if (!row || row.is_archived === true || row.isArchived === true) {
    return {
      success: false,
      valid: false,
      message: 'Invalid or inactive coupon code',
      error: 'Invalid or inactive coupon code',
    };
  }

  const isActive =
    row.is_active !== false &&
    row.active !== false &&
    row.isActive !== false;
  if (!isActive) {
    return {
      success: false,
      valid: false,
      message: 'This coupon is currently inactive',
      error: 'This coupon is currently inactive',
    };
  }

  const startMs = parseDateMs(getField(row, 'start_date', 'startDate', null));
  if (startMs !== null && nowMs < startMs) {
    return {
      success: false,
      valid: false,
      message: 'This coupon is not active yet',
      error: 'This coupon is not active yet',
    };
  }

  const endMs = parseDateMs(
    row.expires_at !== undefined
      ? row.expires_at
      : row.end_date !== undefined
        ? row.end_date
        : row.endDate
  );
  if (endMs !== null && nowMs > endMs) {
    return {
      success: false,
      valid: false,
      message: 'This coupon has expired',
      error: 'This coupon has expired',
    };
  }

  const applicableCourses = getField(row, 'applicable_courses', 'applicableCourses', []);
  if (Array.isArray(applicableCourses) && applicableCourses.length > 0 && courseId) {
    const normalizedCourseId = String(courseId).trim();
    const allowed = applicableCourses.map((c) => String(c).trim());
    if (!allowed.includes(normalizedCourseId)) {
      return {
        success: false,
        valid: false,
        message: 'This coupon is not valid for this course',
        error: 'This coupon is not valid for this course',
      };
    }
  }

  const price = Math.max(0, Number(coursePrice) || 0);
  const minPurchase = Number(getField(row, 'min_purchase_amount', 'minPurchaseAmount', 0) || 0);
  if (minPurchase > 0 && price < minPurchase) {
    const message = `Minimum purchase of ₹${minPurchase} required`;
    return { success: false, valid: false, message, error: message };
  }

  const rawMaxUses = getField(row, 'max_uses', 'totalUsageLimit', null);
  const maxUses =
    rawMaxUses !== null && rawMaxUses !== undefined && rawMaxUses !== '' ? Number(rawMaxUses) : null;
  const usedCount = Number(getField(row, 'used_count', 'totalUsed', 0) || 0);
  if (maxUses !== null && Number.isFinite(maxUses) && maxUses > 0 && usedCount >= maxUses) {
    return {
      success: false,
      valid: false,
      message: 'Coupon usage limit reached',
      error: 'Coupon usage limit reached',
    };
  }

  const rawPerUserLimit = getField(row, 'per_user_limit', 'perUserLimit', null);
  const perUserLimit =
    rawPerUserLimit !== null && rawPerUserLimit !== undefined && rawPerUserLimit !== ''
      ? Number(rawPerUserLimit)
      : null;
  if (
    perUserLimit !== null &&
    Number.isFinite(perUserLimit) &&
    perUserLimit > 0 &&
    userUsageCount >= perUserLimit
  ) {
    return {
      success: false,
      valid: false,
      message: 'You have already used this coupon the maximum number of times',
      error: 'You have already used this coupon the maximum number of times',
    };
  }

  const rawType = String(getField(row, 'discount_type', 'discountType', 'percentage'))
    .trim()
    .toLowerCase();
  const isPercent = rawType === 'percentage';
  const discountValue = Number(getField(row, 'discount_value', 'discountValue', 0) || 0);

  if (!Number.isFinite(discountValue) || discountValue <= 0 || (isPercent && discountValue > 100)) {
    return {
      success: false,
      valid: false,
      message: 'Invalid or inactive coupon code',
      error: 'Invalid or inactive coupon code',
    };
  }

  let discountAmount = isPercent
    ? Math.round((price * discountValue) / 100)
    : Math.round(discountValue);

  const rawMaxDiscount = getField(row, 'max_discount_amount', 'maxDiscountAmount', null);
  const maxDiscount =
    rawMaxDiscount !== null && rawMaxDiscount !== undefined && rawMaxDiscount !== ''
      ? Number(rawMaxDiscount)
      : null;
  if (
    isPercent &&
    maxDiscount !== null &&
    Number.isFinite(maxDiscount) &&
    maxDiscount > 0 &&
    discountAmount > maxDiscount
  ) {
    discountAmount = Math.round(maxDiscount);
  }

  discountAmount = Math.min(Math.max(0, discountAmount), price);
  const finalPrice = Math.max(0, price - discountAmount);

  return {
    success: true,
    valid: true,
    code: normalizeCode(row.code),
    couponId: row.id,
    discountType: isPercent ? 'percentage' : 'fixed',
    discountValue,
    originalPrice: price,
    discountAmount,
    finalPrice,
    message: 'Coupon applied!',
  };
}
