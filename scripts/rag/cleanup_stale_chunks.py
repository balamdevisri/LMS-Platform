#!/usr/bin/env python3
"""Phase 6: remove stale RAG chunks + expired tutor cache from Firestore.

Compares scripts/rag/chunks.json (run chunk_courses.py first) with the
`ragChunks` collection: docs whose id is no longer produced (lesson edited/
deleted) are stale. Also purges `tutorCache` entries older than the TTL.

Dry-run by default; pass --apply to delete. Needs the same env as upload:
  FIREBASE_SERVICE_ACCOUNT_PATH=/path/to/service-account.json
Usage:
  python scripts/rag/cleanup_stale_chunks.py            # report only
  python scripts/rag/cleanup_stale_chunks.py --apply    # delete stale
  python scripts/rag/cleanup_stale_chunks.py --apply --cache-days 14
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CHUNKS = Path(__file__).resolve().parent / "chunks.json"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="actually delete (default dry-run)")
    ap.add_argument("--cache-days", type=int, default=int(os.getenv("TUTOR_CACHE_TTL_DAYS", "14")))
    args = ap.parse_args()

    if not CHUNKS.exists():
        print("chunks.json missing - run: python scripts/rag/chunk_courses.py")
        return 1
    wanted = {c["id"] for c in json.loads(CHUNKS.read_text(encoding="utf-8"))}
    print(f"Current chunks from courses: {len(wanted)}")

    path = os.getenv("FIREBASE_SERVICE_ACCOUNT_PATH", "").strip()
    raw = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
    if not path and not raw:
        print("Set FIREBASE_SERVICE_ACCOUNT_PATH (or _JSON) first. Secret - never commit it.")
        return 1
    import firebase_admin
    from firebase_admin import credentials, firestore

    if not firebase_admin._apps:
        cred = credentials.Certificate(json.loads(raw) if raw else path)
        firebase_admin.initialize_app(cred)
    db = firestore.client()

    existing = {d.id for d in db.collection("ragChunks").select([]).stream()}
    stale = sorted(existing - wanted)
    missing = wanted - existing
    print(f"Firestore ragChunks: {len(existing)} | stale: {len(stale)} | not yet uploaded: {len(missing)}")
    if missing:
        print("  (run embed_upload_firestore.py --apply to upload the missing ones)")

    cutoff = time.time() - args.cache_days * 86400
    expired_cache = []
    for d in db.collection("tutorCache").stream():
        created = (d.to_dict() or {}).get("createdAt")
        ts = created.timestamp() if hasattr(created, "timestamp") else 0
        if ts and ts < cutoff:
            expired_cache.append(d.id)
    print(f"Expired tutorCache entries (>{args.cache_days}d): {len(expired_cache)}")

    if not args.apply:
        print("Dry-run only. Re-run with --apply to delete stale chunks + expired cache.")
        return 0
    for coll, ids in (("ragChunks", stale), ("tutorCache", expired_cache)):
        for i in range(0, len(ids), 400):
            batch = db.batch()
            for doc_id in ids[i:i + 400]:
                batch.delete(db.collection(coll).document(doc_id))
            batch.commit()
        print(f"Deleted {len(ids)} from {coll}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
