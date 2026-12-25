"""Server-side coupon validation for KaizenQ checkout.

Why this exists: Firestore rules keep ``allow list: if isAdmin();`` on
``/coupons`` so students cannot enumerate coupon codes from the browser.
Students submit one code; this module (running with the Firebase Admin SDK
on the Render AI service) looks that single code up and evaluates it.

Pure logic + a duck-typed Firestore handle, so unit tests can pass a fake
Firestore without firebase-admin installed. Field names mirror the admin
coupon documents written by frontend/src/services/couponService.ts
(discount_type, discount_value, max_discount_amount, min_purchase_amount,
applicable_courses, max_uses, used_count, per_user_limit, is_active,
is_archived, start_date, expires_at).
"""

from __future__ import annotations

import math
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Any, Deque, Dict, Optional

INVALID_MESSAGE = "Invalid or inactive coupon code"


def normalize_code(value: Any) -> str:
    return str(value or "").strip().upper()


def _field(row: Dict[str, Any], *names: str, default: Any = None) -> Any:
    for name in names:
        if name in row and row[name] is not None:
            return row[name]
    return default


def _to_float(value: Any, default: Optional[float] = None) -> Optional[float]:
    if value is None or value == "" or isinstance(value, bool):
        return default
    try:
        num = float(value)
    except (TypeError, ValueError):
        return default
    return num if math.isfinite(num) else default


def _parse_date_ms(value: Any) -> Optional[float]:
    """Accept ISO strings, epoch seconds/ms, and Firestore timestamps."""
    if value is None or value == "":
        return None
    # Firestore Timestamp / datetime objects from the Admin SDK.
    if isinstance(value, datetime):
        dt = value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return dt.timestamp() * 1000
    seconds = getattr(value, "seconds", None)
    if isinstance(seconds, (int, float)):
        return float(seconds) * 1000
    if isinstance(value, dict) and isinstance(value.get("seconds"), (int, float)):
        return float(value["seconds"]) * 1000
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        # Heuristic: < 1e11 is epoch seconds, otherwise epoch ms.
        return float(value) * 1000 if abs(value) < 1e11 else float(value)
    text = str(value).strip()
    if not text:
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.timestamp() * 1000


def _invalid(message: str = INVALID_MESSAGE, code: str = "") -> Dict[str, Any]:
    return {
        "success": False,
        "valid": False,
        "code": code,
        "message": message,
        "error": message,
    }


def _rank(row: Dict[str, Any]) -> int:
    score = 0
    if row.get("is_archived") is not True and row.get("isArchived") is not True:
        score += 2
    if row.get("is_active") is not False and row.get("active") is not False:
        score += 1
    return score


def find_coupon_by_code(db: Any, code: str) -> Optional[Dict[str, Any]]:
    """Exact code match, then code-keyed doc, then a bounded server scan."""
    collection = db.collection("coupons")

    exact = [
        {"id": snap.id, **(snap.to_dict() or {})}
        for snap in collection.where("code", "==", code).limit(10).stream()
    ]
    if exact:
        return sorted(exact, key=_rank, reverse=True)[0]

    direct = collection.document(code).get()
    if getattr(direct, "exists", False):
        return {"id": direct.id, **(direct.to_dict() or {})}

    # Legacy fallback: admin docs are stored upper-case, but tolerate a
    # lower-case / whitespace-padded code field. Server-side only, bounded.
    matches = [
        {"id": snap.id, **(snap.to_dict() or {})}
        for snap in collection.limit(500).stream()
        if normalize_code((snap.to_dict() or {}).get("code")) == code
    ]
    if not matches:
        return None
    return sorted(matches, key=_rank, reverse=True)[0]


_COMPLETED_EXCLUDED = {"failed", "cancelled", "canceled", "refunded", "pending", "created"}


def count_user_coupon_usage(db: Any, code: str, uid: Optional[str]) -> int:
    if not uid:
        return 0
    count = 0
    for snap in db.collection("payments").where("user_id", "==", uid).stream():
        payment = snap.to_dict() or {}
        used_code = normalize_code(payment.get("coupon_code") or payment.get("couponCode"))
        status = str(payment.get("status") or "").strip().lower()
        if used_code == code and status not in _COMPLETED_EXCLUDED:
            count += 1
    return count


def evaluate_coupon(
    row: Optional[Dict[str, Any]],
    *,
    code: str,
    course_id: str = "",
    course_price: float = 0,
    user_usage_count: int = 0,
    now_ms: Optional[float] = None,
) -> Dict[str, Any]:
    """Mirror of couponService.evaluateCouponRow / api couponRules."""
    if not row or row.get("is_archived") is True or row.get("isArchived") is True:
        return _invalid(code=code)

    if (
        row.get("is_active") is False
        or row.get("active") is False
        or row.get("isActive") is False
    ):
        return _invalid("This coupon is currently inactive", code)

    now = now_ms if now_ms is not None else time.time() * 1000
    start_ms = _parse_date_ms(_field(row, "start_date", "startDate"))
    if start_ms is not None and now < start_ms:
        return _invalid("This coupon is not active yet", code)

    end_ms = _parse_date_ms(_field(row, "expires_at", "end_date", "endDate"))
    if end_ms is not None and now > end_ms:
        return _invalid("This coupon has expired", code)

    applicable = _field(row, "applicable_courses", "applicableCourses")
    if isinstance(applicable, list) and applicable and course_id:
        allowed = {str(c).strip() for c in applicable}
        if str(course_id).strip() not in allowed:
            return _invalid("This coupon is not valid for this course", code)

    price = max(0.0, _to_float(course_price, 0.0) or 0.0)
    min_purchase = _to_float(_field(row, "min_purchase_amount", "minPurchaseAmount"), 0.0) or 0.0
    if min_purchase > 0 and price < min_purchase:
        amount = int(min_purchase) if float(min_purchase).is_integer() else min_purchase
        return _invalid(f"Minimum purchase of ₹{amount} required", code)

    max_uses = _to_float(_field(row, "max_uses", "totalUsageLimit"))
    used_count = _to_float(_field(row, "used_count", "totalUsed"), 0.0) or 0.0
    if max_uses is not None and max_uses > 0 and used_count >= max_uses:
        return _invalid("Coupon usage limit reached", code)

    per_user_limit = _to_float(_field(row, "per_user_limit", "perUserLimit"))
    if (
        per_user_limit is not None
        and per_user_limit > 0
        and user_usage_count >= per_user_limit
    ):
        return _invalid(
            "You have already used this coupon the maximum number of times", code
        )

    discount_type = str(
        _field(row, "discount_type", "discountType", default="percentage") or "percentage"
    ).strip().lower()
    is_percent = discount_type != "fixed"
    discount_value = _to_float(_field(row, "discount_value", "discountValue"), 0.0) or 0.0
    if discount_value <= 0 or (is_percent and discount_value > 100):
        return _invalid(code=code)

    if is_percent:
        discount_amount = round(price * discount_value / 100)
        max_discount = _to_float(_field(row, "max_discount_amount", "maxDiscountAmount"))
        if max_discount is not None and max_discount > 0:
            discount_amount = min(discount_amount, round(max_discount))
    else:
        discount_amount = round(discount_value)
    discount_amount = max(0, min(int(discount_amount), int(round(price))))
    final_price = max(0, int(round(price)) - discount_amount)

    return {
        "success": True,
        "valid": True,
        "code": code,
        "couponId": str(row.get("id") or ""),
        "discountType": "percentage" if is_percent else "fixed",
        "discountValue": discount_value,
        "discountAmount": discount_amount,
        "originalPrice": int(round(price)),
        "finalPrice": final_price,
        "message": f"Coupon applied! You saved ₹{discount_amount}.",
    }


def validate_coupon(
    db: Any,
    payload: Dict[str, Any],
    uid: Optional[str] = None,
) -> Dict[str, Any]:
    """Full validation against Firestore. ``db`` is an Admin SDK client."""
    code = normalize_code(
        payload.get("couponCode") or payload.get("code") or payload.get("coupon_code")
    )
    if not code:
        return _invalid("Please enter a coupon code")
    course_id = str(payload.get("courseId") or payload.get("course_id") or "").strip()
    course_price = (
        _to_float(
            payload.get("coursePrice", payload.get("price", payload.get("originalPrice"))),
            0.0,
        )
        or 0.0
    )

    row = find_coupon_by_code(db, code)
    if row is None:
        return _invalid(code=code)

    user_usage_count = 0
    per_user_limit = _to_float(_field(row, "per_user_limit", "perUserLimit"))
    if per_user_limit is not None and per_user_limit > 0 and uid:
        user_usage_count = count_user_coupon_usage(db, code, uid)

    return evaluate_coupon(
        row,
        code=code,
        course_id=course_id,
        course_price=course_price,
        user_usage_count=user_usage_count,
    )


class CouponRateLimiter:
    """Light per-IP limiter so coupon codes cannot be brute-forced."""

    def __init__(self, limit_per_minute: int = 30) -> None:
        self.limit = max(1, int(limit_per_minute))
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)

    def allow(self, key: str, now: Optional[float] = None) -> bool:
        current = time.monotonic() if now is None else now
        bucket = self._buckets[key or "anonymous"]
        cutoff = current - 60.0
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self.limit:
            return False
        bucket.append(current)
        return True
