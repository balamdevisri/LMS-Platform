"""Unit tests for coupons.py with a fake Firestore (no firebase-admin).

Run: python -m unittest test_coupons -v   (from ai-python/)
"""

import unittest
from datetime import datetime, timedelta, timezone

from coupons import CouponRateLimiter, evaluate_coupon, validate_coupon


class FakeSnap:
    def __init__(self, doc_id, data):
        self.id = doc_id
        self._data = data
        self.exists = data is not None

    def to_dict(self):
        return dict(self._data) if self._data is not None else None


class FakeQuery:
    def __init__(self, docs):
        self._docs = docs
        self._limit = None

    def limit(self, n):
        self._limit = n
        return self

    def stream(self):
        docs = self._docs[: self._limit] if self._limit else self._docs
        return iter(docs)


class FakeCollection:
    def __init__(self, rows):
        self._rows = rows  # {doc_id: data}

    def where(self, field, op, value):
        assert op == "=="
        return FakeQuery(
            [FakeSnap(i, d) for i, d in self._rows.items() if d.get(field) == value]
        )

    def limit(self, n):
        return FakeQuery([FakeSnap(i, d) for i, d in self._rows.items()]).limit(n)

    def document(self, doc_id):
        data = self._rows.get(doc_id)
        return _FakeDocRef(FakeSnap(doc_id, data))


class _FakeDocRef:
    def __init__(self, snap):
        self._snap = snap

    def get(self):
        return self._snap


class FakeDb:
    def __init__(self, coupons=None, payments=None):
        self._data = {"coupons": coupons or {}, "payments": payments or {}}

    def collection(self, name):
        return FakeCollection(self._data[name])


def coupon_row(**overrides):
    row = {
        "id": "cpn_test1",
        "code": "KAIZENQ1",
        "discount_type": "percentage",
        "discount_value": 20,
        "max_discount_amount": None,
        "min_purchase_amount": 0,
        "applicable_courses": [],
        "max_uses": None,
        "used_count": 0,
        "per_user_limit": 1,
        "is_active": True,
        "is_archived": False,
        "start_date": None,
        "expires_at": None,
    }
    row.update(overrides)
    return row


class ValidateCouponTests(unittest.TestCase):
    def test_valid_percentage_coupon(self):
        db = FakeDb(coupons={"cpn_test1": coupon_row()})
        result = validate_coupon(
            db, {"couponCode": " kaizenq1 ", "courseId": "linux", "coursePrice": 499}
        )
        self.assertTrue(result["valid"])
        self.assertTrue(result["success"])
        self.assertEqual(result["couponId"], "cpn_test1")
        self.assertEqual(result["discountType"], "percentage")
        self.assertEqual(result["discountAmount"], 100)  # round(499*0.2)
        self.assertEqual(result["originalPrice"], 499)
        self.assertEqual(result["finalPrice"], 399)

    def test_not_found_is_clear_invalid_not_api_error(self):
        result = validate_coupon(FakeDb(), {"couponCode": "NOPE", "coursePrice": 499})
        self.assertFalse(result["valid"])
        self.assertIn("Invalid or inactive coupon code", result["message"])
        self.assertNotIn("unavailable", result["message"].lower())

    def test_max_discount_cap_and_fixed(self):
        capped = evaluate_coupon(
            coupon_row(max_discount_amount=50), code="KAIZENQ1", course_price=1000
        )
        self.assertEqual(capped["discountAmount"], 50)
        fixed = evaluate_coupon(
            coupon_row(discount_type="fixed", discount_value=150),
            code="KAIZENQ1",
            course_price=499,
        )
        self.assertEqual((fixed["discountAmount"], fixed["finalPrice"]), (150, 349))
        # Fixed discount never exceeds the price.
        over = evaluate_coupon(
            coupon_row(discount_type="fixed", discount_value=9999),
            code="KAIZENQ1",
            course_price=299,
        )
        self.assertEqual((over["discountAmount"], over["finalPrice"]), (299, 0))

    def test_inactive_archived_expired_not_started(self):
        cases = [
            ({"is_active": False}, "inactive"),
            ({"is_archived": True}, "Invalid"),
            (
                {"expires_at": (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()},
                "expired",
            ),
            (
                {"start_date": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()},
                "not active yet",
            ),
        ]
        for overrides, needle in cases:
            with self.subTest(overrides=overrides):
                result = evaluate_coupon(
                    coupon_row(**overrides), code="KAIZENQ1", course_price=499
                )
                self.assertFalse(result["valid"])
                self.assertIn(needle, result["message"])

    def test_min_purchase_applicable_courses_and_usage_limit(self):
        result = evaluate_coupon(
            coupon_row(min_purchase_amount=999), code="KAIZENQ1", course_price=499
        )
        self.assertIn("Minimum purchase of ₹999", result["message"])

        result = evaluate_coupon(
            coupon_row(applicable_courses=["python"]),
            code="KAIZENQ1",
            course_id="linux",
            course_price=499,
        )
        self.assertIn("not valid for this course", result["message"])

        result = evaluate_coupon(
            coupon_row(max_uses=10, used_count=10), code="KAIZENQ1", course_price=499
        )
        self.assertIn("usage limit reached", result["message"])

    def test_per_user_limit_counts_completed_payments_only(self):
        db = FakeDb(
            coupons={"cpn_test1": coupon_row(per_user_limit=1)},
            payments={
                "p1": {"user_id": "u1", "coupon_code": "KAIZENQ1", "status": "captured"},
                "p2": {"user_id": "u2", "coupon_code": "KAIZENQ1", "status": "failed"},
            },
        )
        used = validate_coupon(db, {"couponCode": "KAIZENQ1", "coursePrice": 499}, uid="u1")
        self.assertFalse(used["valid"])
        self.assertIn("already used", used["message"])
        fresh = validate_coupon(db, {"couponCode": "KAIZENQ1", "coursePrice": 499}, uid="u2")
        self.assertTrue(fresh["valid"])

    def test_code_keyed_doc_and_lowercase_code_field(self):
        db = FakeDb(coupons={"SAVE10": coupon_row(id="SAVE10", code="SAVE10")})
        self.assertTrue(
            validate_coupon(db, {"couponCode": "SAVE10", "coursePrice": 100})["valid"]
        )
        legacy = FakeDb(coupons={"cpn_x": coupon_row(code=" save10 ")})
        self.assertTrue(
            validate_coupon(legacy, {"couponCode": "SAVE10", "coursePrice": 100})["valid"]
        )

    def test_rate_limiter(self):
        limiter = CouponRateLimiter(limit_per_minute=3)
        self.assertTrue(all(limiter.allow("1.2.3.4", now=100.0) for _ in range(3)))
        self.assertFalse(limiter.allow("1.2.3.4", now=100.0))
        self.assertTrue(limiter.allow("1.2.3.4", now=161.0))
        self.assertTrue(limiter.allow("5.6.7.8", now=100.0))


if __name__ == "__main__":
    unittest.main()
