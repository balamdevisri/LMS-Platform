import hashlib
import hmac
import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent))
import main as ai_main  # noqa: E402

client = TestClient(ai_main.app)


def test_verify_razorpay_signature_valid(monkeypatch) -> None:
    secret = "test_rzp_secret_123"
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", secret)
    order_id = "order_ABC123"
    payment_id = "pay_XYZ789"
    expected_sig = hmac.new(
        secret.encode("utf-8"),
        f"{order_id}|{payment_id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    resp = client.post(
        "/payments/verify-signature",
        json={
            "razorpay_order_id": order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": expected_sig,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["configured"] is True
    assert body["verified"] is True
    assert body["success"] is True


def test_verify_razorpay_signature_invalid(monkeypatch) -> None:
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "test_rzp_secret_123")
    resp = client.post(
        "/payments/verify-signature",
        json={
            "razorpay_order_id": "order_ABC123",
            "razorpay_payment_id": "pay_XYZ789",
            "razorpay_signature": "tampered_signature_000",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["configured"] is True
    assert body["verified"] is False
    assert body["success"] is False


def test_verify_razorpay_signature_unconfigured(monkeypatch) -> None:
    monkeypatch.delenv("RAZORPAY_KEY_SECRET", raising=False)
    monkeypatch.setattr(ai_main, "RAZORPAY_KEY_SECRET", "")
    resp = client.post(
        "/payments/verify-signature",
        json={
            "razorpay_order_id": "order_ABC123",
            "razorpay_payment_id": "pay_XYZ789",
            "razorpay_signature": "any_signature_1234",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["configured"] is False
    assert body["verified"] is False
