"""KaizenQ RAG tutor (Phase 2): Firestore vector search + Gemini trainer.

Flow: embed question (Gemini) -> Firestore `ragChunks` findNearest (cosine)
-> top chunks as grounded context -> Gemini answer with [1][2] citations.

Everything is optional/fail-soft: if GEMINI_API_KEY or Firebase credentials
are missing, or the vector index is not ready, `rag_answer()` returns None
and main.py falls back to the existing non-RAG tutor. No secrets in code.

Env:
  GEMINI_API_KEY                  required for embeddings + answer
  GEMINI_MODEL                    default gemini-3.8-flash (as main.py)
  EMBEDDING_MODEL                 default gemini-embedding-001
  EMBEDDING_DIM                   default 768 (must match index + upload)
  FIREBASE_SERVICE_ACCOUNT_PATH   service-account JSON path (Render secret file)
  FIREBASE_SERVICE_ACCOUNT_JSON   alternative: raw JSON in env var
  RAG_TOP_K                       default 5
  RAG_MAX_DISTANCE                cosine distance cutoff, default 0.65
"""
from __future__ import annotations

import json
import os
from typing import Any

_db = None
_db_tried = False


def _firestore():
    global _db, _db_tried
    if _db_tried:
        return _db
    _db_tried = True
    try:
        import firebase_admin
        from firebase_admin import credentials, firestore

        if not firebase_admin._apps:
            raw = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
            path = os.getenv("FIREBASE_SERVICE_ACCOUNT_PATH", "").strip()
            if raw:
                cred = credentials.Certificate(json.loads(raw))
            elif path and os.path.exists(path):
                cred = credentials.Certificate(path)
            else:
                return None
            firebase_admin.initialize_app(cred)
        _db = firestore.client()
    except Exception:
        _db = None
    return _db


def rag_configured() -> bool:
    return bool(os.getenv("GEMINI_API_KEY", "").strip()) and _firestore() is not None


def _embed_query(client: Any, question: str) -> list[float]:
    from google.genai import types

    resp = client.models.embed_content(
        model=os.getenv("EMBEDDING_MODEL", "gemini-embedding-001"),
        contents=question,
        config=types.EmbedContentConfig(
            task_type="RETRIEVAL_QUERY",
            output_dimensionality=int(os.getenv("EMBEDDING_DIM", "768")),
        ),
    )
    return list(resp.embeddings[0].values)


def retrieve(question: str, course_slug: str | None = None) -> list[dict[str, Any]]:
    """Top-k course chunks for the question; [] if RAG unavailable."""
    db = _firestore()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if db is None or not api_key:
        return []
    try:
        from google import genai
        from google.cloud.firestore_v1.base_vector_query import DistanceMeasure
        from google.cloud.firestore_v1.vector import Vector

        vector = _embed_query(genai.Client(api_key=api_key), question)
        query = db.collection("ragChunks")
        # Prefer same-course chunks when we know the course; fall back to all.
        for scoped in ([course_slug] if course_slug else []) + [None]:
            q = query.where("courseSlug", "==", scoped) if scoped else query
            docs = q.find_nearest(
                vector_field="embedding",
                query_vector=Vector(vector),
                distance_measure=DistanceMeasure.COSINE,
                limit=int(os.getenv("RAG_TOP_K", "5")),
                distance_result_field="distance",
            ).get()
            hits = []
            max_dist = float(os.getenv("RAG_MAX_DISTANCE", "0.65"))
            for d in docs:
                data = d.to_dict() or {}
                if float(data.get("distance", 1.0)) <= max_dist:
                    hits.append(data)
            if hits:
                return hits
        return []
    except Exception:
        return []  # index not ready / quota / etc. -> caller falls back


def rag_answer(req: Any, mode_instruction: str, lang_instruction: str) -> dict[str, Any] | None:
    """Grounded trainer answer with citations, or None to fall back."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None
    chunks = retrieve(req.question, getattr(req, "course_slug", None))
    if not chunks:
        return None
    try:
        from google import genai

        sources = []
        context_parts = []
        for i, c in enumerate(chunks, 1):
            sources.append({
                "index": i,
                "courseSlug": c.get("courseSlug", ""),
                "courseTitle": c.get("courseTitle", ""),
                "moduleTitle": c.get("moduleTitle", ""),
                "lessonTitle": c.get("lessonTitle", ""),
                "lessonId": c.get("lessonId", ""),
            })
            context_parts.append(
                f"[{i}] {c.get('courseTitle','')} > {c.get('moduleTitle','')} > {c.get('lessonTitle','')}\n{c.get('text','')}"
            )
        trainer = (
            "You are KaizenQ's personal trainer-teacher. Teach step by step in small steps, "
            "check understanding with ONE short question at the end, correct mistakes gently, "
            "keep it conversational and suitable for voice replies."
            if getattr(req, "trainer", False)
            else "You are KaizenQ's advanced engineering AI Tutor."
        )
        history = "\n".join(
            f"{'Student' if h.role == 'user' else 'Tutor'}: {h.text.strip()}" for h in req.history[-8:]
        )
        prompt = "\n\n".join(filter(None, [
            trainer,
            f"Mode ({req.mode}): {mode_instruction}",
            f"Language style: {lang_instruction}",
            "Answer ONLY from the course context below. Cite sources inline like [1], [2]. "
            "If the context does not cover the question, say so honestly and suggest the closest lesson. "
            "Never invent KaizenQ course content.",
            "Course context:\n" + "\n\n".join(context_parts),
            f"Student code/error:\n```\n{req.student_code.strip()[:3000]}\n```" if req.student_code.strip() else "",
            f"Recent conversation:\n{history}" if history else "",
            f"Student question: {req.question.strip()}",
        ]))
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL", "gemini-3.8-flash"), contents=prompt
        )
        answer = (response.text or "").strip()
        if not answer:
            return None
        return {"success": True, "answer": answer, "provider": "gemini-rag",
                "mode": req.mode, "sources": sources}
    except Exception:
        return None
