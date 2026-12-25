"""Phase 6 safety/cost for /ai/tutor: optional Firebase auth, daily quota,
answer cache, usage recording. All fail-soft: Firestore problems never break
the tutor; in-memory fallbacks keep basic protection on a single instance.

Env:
  TUTOR_REQUIRE_AUTH        "true" to require a valid Firebase ID token.
                            Default false: signed-out students still work
                            (frontend already sends a token when signed in).
  TUTOR_DAILY_LIMIT_USER    per signed-in user/day, default 100
  TUTOR_DAILY_LIMIT_ANON    per IP/day when anonymous, default 20
  TUTOR_CACHE_TTL_DAYS      cached answer lifetime, default 14
Firestore (Admin SDK, bypasses rules): tutorCache/{key}, tutorUsage/{date}_{hash}
Rules: both admin-read only; clients never write.
"""
from __future__ import annotations

import hashlib
import os
import threading
import re
import time
from collections import OrderedDict
from datetime import date, timezone, datetime
from typing import Any

from rag_tutor import firestore_db

_mem_quota: dict[str, int] = {}
_mem_cache: "OrderedDict[str, dict[str, Any]]" = OrderedDict()
_MEM_CACHE_MAX = 500


def _bg(fn) -> None:
    """Fire-and-forget Firestore write: never block the student's answer."""
    threading.Thread(target=lambda: _safe(fn), daemon=True).start()


def _safe(fn) -> None:
    try:
        fn()
    except Exception:
        pass
CACHE_VERSION = "v2"  # bump to invalidate wrong/partial-index cached answers


def require_auth() -> bool:
    return os.getenv("TUTOR_REQUIRE_AUTH", "").strip().lower() in ("1", "true", "yes")


def client_ip(request: Any) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    return (fwd.split(",")[0].strip() if fwd else None) or (
        request.client.host if getattr(request, "client", None) else "anonymous"
    )


def verify_token(request: Any) -> dict[str, Any] | None:
    """Return {'uid','email'} for a valid Firebase ID token, else None.

    None covers: no token, token invalid, or Firebase not configured on the
    backend. Caller decides (via TUTOR_REQUIRE_AUTH) whether None is allowed.
    """
    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        return None
    token = auth[7:].strip()
    if not token or firestore_db() is None:
        return None
    try:
        from firebase_admin import auth as fb_auth

        decoded = fb_auth.verify_id_token(token)
        return {"uid": decoded.get("uid", ""), "email": decoded.get("email", "")}
    except Exception:
        return None


def _today() -> str:
    return datetime.now(timezone.utc).date().isoformat()


def _usage_id(identity: str) -> str:
    return f"{_today()}_{hashlib.sha256(identity.encode()).hexdigest()[:24]}"


def check_and_count_quota(identity: str, signed_in: bool) -> tuple[bool, int]:
    """Memory-first quota (instant); Firestore persist in background.
    Single-instance Render: memory is authoritative while process lives."""
    limit = int(os.getenv(
        "TUTOR_DAILY_LIMIT_USER" if signed_in else "TUTOR_DAILY_LIMIT_ANON",
        "100" if signed_in else "20",
    ))
    key = _usage_id(identity)
    _mem_quota[key] = _mem_quota.get(key, 0) + 1
    count = _mem_quota[key]
    for k in [k for k in _mem_quota if not k.startswith(_today())]:
        _mem_quota.pop(k, None)

    def _persist():
        db = firestore_db()
        if db is None:
            return
        from google.cloud.firestore_v1 import Increment

        db.collection("tutorUsage").document(key).set({
            "date": _today(), "identityHash": key.split("_", 1)[1],
            "signedIn": signed_in, "count": Increment(1),
            "updatedAt": datetime.now(timezone.utc),
        }, merge=True)

    _bg(_persist)
    return count <= limit, max(0, limit - count)


def record_usage(identity: str, *, cached: bool, provider: str) -> None:
    def _write():
        db = firestore_db()
        if db is None:
            return
        from google.cloud.firestore_v1 import Increment

        db.collection("tutorUsage").document(_usage_id(identity)).set({
            "cacheHits": Increment(1 if cached else 0),
            "ragAnswers": Increment(1 if provider == "gemini-rag" else 0),
            "lastProvider": provider,
        }, merge=True)

    _bg(_write)


def cache_key(req: Any) -> str | None:
    """Only cache context-free common questions (no history/code/personal data)."""
    if getattr(req, "history", None) or (getattr(req, "student_code", "") or "").strip():
        return None
    q = re.sub(r"\s+", " ", (req.question or "").strip().lower())
    if len(q) < 8:
        return None
    raw = "|".join([CACHE_VERSION, q, str(req.course_slug or ""), str(req.lesson_title or ""),
                    str(req.mode), str(req.language_style), str(bool(req.trainer))])
    return hashlib.sha256(raw.encode()).hexdigest()[:40]


def cache_get(key: str) -> dict[str, Any] | None:
    hit = _mem_cache.get(key)
    if hit:
        _mem_cache.move_to_end(key)
        return hit
    db = firestore_db()
    if db is None:
        return None
    try:
        snap = db.collection("tutorCache").document(key).get()
        if not snap.exists:
            return None
        data = snap.to_dict() or {}
        created = data.get("createdAt")
        ttl = int(os.getenv("TUTOR_CACHE_TTL_DAYS", "14")) * 86400
        ts = created.timestamp() if hasattr(created, "timestamp") else float(created or 0)
        if ts and time.time() - ts > ttl:
            return None
        def _hit():
            from google.cloud.firestore_v1 import Increment

            snap.reference.set({"hits": Increment(1)}, merge=True)

        _bg(_hit)
        result = {"answer": data.get("answer", ""), "provider": data.get("provider", "gemini-rag"),
                  "sources": data.get("sources", []), "followups": data.get("followups", [])}
        if result["answer"]:
            _mem_put(key, result)
            return result
    except Exception:
        pass
    return None


def _mem_put(key: str, value: dict[str, Any]) -> None:
    _mem_cache[key] = value
    _mem_cache.move_to_end(key)
    while len(_mem_cache) > _MEM_CACHE_MAX:
        _mem_cache.popitem(last=False)


def cache_put(key: str, result: dict[str, Any]) -> None:
    if not result.get("answer") or result.get("provider") != "gemini-rag" or not result.get("sources"):  # never cache generic/fallback: partial index answers must not stick for 14 days
        return
    value = {"answer": result["answer"], "provider": result.get("provider", ""),
             "sources": result.get("sources", []), "followups": result.get("followups", [])}
    _mem_put(key, value)

    def _write():
        db = firestore_db()
        if db is not None:
            db.collection("tutorCache").document(key).set({
                **value, "cacheVersion": CACHE_VERSION, "hits": 0,
                "createdAt": datetime.now(timezone.utc),
            }, merge=True)

    _bg(_write)


def followups_for(req: Any, sources: list[dict[str, Any]] | None = None) -> list[str]:
    topic = (sources[0].get("lessonTitle") if sources else None) or req.lesson_title or "this topic"
    if req.mode == "quiz":
        return [f"Explain the answers for {topic}", f"Give me 3 harder questions on {topic}"]
    if req.mode == "debug":
        return ["Why did this error happen?", f"Show a practice exercise on {topic}"]
    return [
        f"Give a real-world example of {topic}",
        f"Quiz me on {topic}",
        f"What should I learn next after {topic}?",
    ]
