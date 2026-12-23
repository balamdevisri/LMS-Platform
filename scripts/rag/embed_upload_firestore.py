#!/usr/bin/env python3
"""Phase 1b: embed chunks with Gemini and upload to Firestore `ragChunks`.

DRY-RUN BY DEFAULT: prints what would happen, writes nothing, calls no APIs.
Pass --apply to actually embed + upload. Resumable: existing doc IDs with a
matching contentHash are skipped, so re-running only fills gaps.

Env (never hardcode secrets):
  GEMINI_API_KEY                 Gemini API key (embedding + tutor)
  FIREBASE_SERVICE_ACCOUNT_PATH  path to Firebase service-account JSON
  EMBEDDING_MODEL                default gemini-embedding-001
  EMBEDDING_DIM                  default 768 (must match vector index)
  FIRESTORE_PROJECT_ID           optional; taken from service account if unset

Install: pip install google-genai firebase-admin
Usage:
  python3 scripts/rag/chunk_courses.py
  python3 scripts/rag/embed_upload_firestore.py            # dry-run
  python3 scripts/rag/embed_upload_firestore.py --apply    # real upload
  python3 scripts/rag/embed_upload_firestore.py --apply --limit 20   # test batch
"""
from __future__ import annotations
import argparse, hashlib, json, os, sys, time
from pathlib import Path

HERE = Path(__file__).parent

def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true", help="actually embed + upload (default dry-run)")
    ap.add_argument("--chunks", default=str(HERE / "chunks.json"))
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--batch", type=int, default=50, help="Firestore batch size (max 500)")
    args = ap.parse_args()

    chunks = json.loads(Path(args.chunks).read_text(encoding="utf-8"))
    if args.limit:
        chunks = chunks[: args.limit]
    model = os.getenv("EMBEDDING_MODEL", "gemini-embedding-001")
    dim = int(os.getenv("EMBEDDING_DIM", "768"))
    print(f"Chunks: {len(chunks)}  Model: {model}  Dim: {dim}  Mode: {'APPLY' if args.apply else 'DRY-RUN'}")
    if not args.apply:
        print("Dry-run only. Set GEMINI_API_KEY + FIREBASE_SERVICE_ACCOUNT_PATH and re-run with --apply.")
        print("Sample doc:", {k: chunks[0][k] for k in ('id','courseSlug','moduleTitle','lessonTitle','charCount')})
        return

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    sa_path = os.getenv("FIREBASE_SERVICE_ACCOUNT_PATH", "").strip()
    if not api_key or not sa_path or not Path(sa_path).exists():
        sys.exit("Missing GEMINI_API_KEY or FIREBASE_SERVICE_ACCOUNT_PATH (existing file). Aborting, nothing written.")

    from google import genai
    from google.genai import types
    import firebase_admin
    from firebase_admin import credentials, firestore
    from google.cloud.firestore_v1.vector import Vector

    if not firebase_admin._apps:
        firebase_admin.initialize_app(credentials.Certificate(sa_path))
    db = firestore.client()
    client = genai.Client(api_key=api_key)
    col = db.collection("ragChunks")

    # Resumable: skip docs already uploaded with same content hash.
    existing = {d.id: (d.to_dict() or {}).get("contentHash") for d in col.select(["contentHash"]).stream()}
    todo = []
    for c in chunks:
        h = hashlib.sha1(c["text"].encode()).hexdigest()
        c["contentHash"] = h
        if existing.get(c["id"]) != h:
            todo.append(c)
    print(f"Already uploaded: {len(chunks)-len(todo)}  To embed/upload: {len(todo)}")

    done = 0
    for start in range(0, len(todo), args.batch):
        group = todo[start:start + args.batch]
        texts = [f"{c['courseTitle']} > {c['moduleTitle']} > {c['lessonTitle']}\n{c['text']}" for c in group]
        resp = None
        for attempt in range(1, 6):
            try:
                resp = client.models.embed_content(
                    model=model, contents=texts,
                    config=types.EmbedContentConfig(task_type="RETRIEVAL_DOCUMENT", output_dimensionality=dim),
                )
                break
            except Exception as exc:
                if "429" in str(exc) or "RESOURCE_EXHAUSTED" in str(exc):
                    wait_s = 62
                    print(f"  rate limit hit (attempt {attempt}/5), waiting {wait_s}s...")
                    time.sleep(wait_s)
                else:
                    raise
        if resp is None:
            sys.exit("Failed after 5 rate-limit retries. Re-run to resume.")
        batch = db.batch()
        for c, emb in zip(group, resp.embeddings):
            batch.set(col.document(c["id"]), {**c, "embedding": Vector(list(emb.values)),
                        "embeddingModel": model, "updatedAt": firestore.SERVER_TIMESTAMP})
        batch.commit()
        done += len(group)
        print(f"  uploaded {done}/{len(todo)}")
        time.sleep(0.5)  # gentle on embedding quota
    print("Done. Create the vector index next (see docs/RAG_TUTOR.md).")

if __name__ == "__main__":
    main()
