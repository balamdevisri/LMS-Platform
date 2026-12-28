"""KaizenQ own-data RAG engine (no external LLM required).

Why this exists (2026-12-28): the AI Assistant / Tutor depended entirely on
Gemini. When Gemini was overloaded/quota-limited every student only saw
"Sorry, the AI Tutor is busy right now" after ~49s. This module builds a
retrieval index directly from KaizenQ's own course data (the same JSON the
site ships) and composes grounded, cited answers extractively, so the
assistant keeps working for free even when the external LLM is down.

Pipeline: course JSON -> lesson chunks -> BM25 index (in memory, lazy)
-> top chunks for the question -> ranked sentences -> trainer-style answer
with [1][2] citations and source metadata for the drawer.

Gemini/Firestore RAG remains as an enhancement for questions our data does
not cover; this engine is the always-on grounded core. No secrets, no
network calls, stdlib only.
"""
from __future__ import annotations

import json
import logging
import math
import os
import re
import threading
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

_log = logging.getLogger("kaizenq.local_rag")

_STOP = {
    "what", "is", "a", "an", "the", "explain", "simply", "with", "example",
    "how", "why", "when", "where", "which", "give", "tell", "about", "in",
    "of", "to", "for", "and", "or", "please", "me", "i", "do", "does",
    "can", "you", "kaizenq", "course", "lesson", "topic", "please",
}
_TOKEN = re.compile(r"[a-z0-9][a-z0-9+#.]{1,}")
_TEXT_FIELDS = ("content", "readingContent", "notes", "conceptTheory", "description")
_SKIP = {"index.json", "internships.json"}


def _tokens(text: str) -> list[str]:
    return [t for t in _TOKEN.findall(text.lower()) if t not in _STOP and len(t) > 2]


def _clean(text: str) -> str:
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"[#>*_`|●•]", " ", text)
    text = re.sub(r"-{2,}", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _lesson_text(lesson: dict) -> str:
    cands = [_clean(str(lesson.get(f) or "")) for f in _TEXT_FIELDS]
    cands = [c for c in cands if len(c) > 80]
    if not cands:
        return ""
    main = max(cands, key=len)
    for c in cands:
        if c is not main and c[:200] not in main and len(c) > 300:
            main += " " + c
    return main


def _split(text: str, size: int = 900) -> list[str]:
    sentences = re.split(r"(?<=[.!?])\s+", text)
    chunks, buf = [], ""
    for s in sentences:
        if len(buf) + len(s) + 1 > size and buf:
            chunks.append(buf.strip())
            buf = s
        else:
            buf = f"{buf} {s}".strip()
    if buf:
        chunks.append(buf.strip())
    return [c for c in chunks if len(c) >= 60]


def _course_dirs() -> list[Path]:
    here = Path(__file__).resolve().parent
    candidates = [
        os.getenv("COURSES_DIR", ""),
        str(here / ".." / "frontend" / "public" / "courses-json"),
        str(here / ".." / "data" / "courses"),
        str(here / "data" / "courses"),
        "frontend/public/courses-json",
        "data/courses",
        "../data/courses",
    ]
    dirs, seen = [], set()
    for c in candidates:
        if not c:
            continue
        p = Path(c).resolve()
        if p.is_dir() and str(p) not in seen:
            seen.add(str(p))
            dirs.append(p)
    return dirs


class _Index:
    def __init__(self) -> None:
        self.chunks: list[dict[str, Any]] = []
        self.df: Counter = Counter()
        self.avg_len = 1.0
        self.courses: set[str] = set()

    def build(self) -> None:
        seen_lessons: set[str] = set()
        for directory in _course_dirs():
            for path in sorted(directory.glob("*.json")):
                if path.name in _SKIP:
                    continue
                try:
                    course = json.loads(path.read_text(encoding="utf-8"))
                except Exception:
                    continue
                if not isinstance(course, dict):
                    continue
                slug = str(course.get("slug") or path.stem)
                title = str(course.get("title") or slug)
                self.courses.add(slug)
                # Course overview chunk (description + outcomes + skills).
                overview = _clean(" ".join(filter(None, [
                    str(course.get("description") or ""),
                    " ".join(map(str, course.get("learningOutcomes") or [])),
                    "Skills: " + ", ".join(map(str, course.get("skills") or [])),
                ])))
                if len(overview) > 80:
                    for piece in _split(overview):
                        self._add(piece, slug, title, "Course overview", title, slug)
                for module in course.get("modules") or []:
                    if not isinstance(module, dict):
                        continue
                    module_title = str(module.get("title") or "")
                    lessons = list(module.get("lessons") or []) + list(module.get("topics") or [])
                    for lesson in lessons:
                        if not isinstance(lesson, dict):
                            continue
                        text = _lesson_text(lesson)
                        if not text:
                            continue
                        lesson_id = str(lesson.get("id") or lesson.get("lessonId") or lesson.get("title") or "")
                        key = f"{slug}|{lesson_id}|{text[:200]}"
                        if key in seen_lessons:
                            continue
                        seen_lessons.add(key)
                        lesson_title = str(lesson.get("title") or module_title)
                        for piece in _split(text):
                            self._add(piece, slug, title, module_title, lesson_title, lesson_id)
        total = sum(c["len"] for c in self.chunks) or 1
        self.avg_len = total / max(1, len(self.chunks))
        _log.info("local RAG index: %d chunks, %d courses", len(self.chunks), len(self.courses))

    def _add(self, text: str, slug: str, course_title: str, module_title: str,
             lesson_title: str, lesson_id: str) -> None:
        # Title terms count extra: a question naming the lesson should win.
        weighted = text + " " + (lesson_title + " ") * 3 + (module_title + " ") * 2 + course_title
        tf = Counter(_tokens(weighted))
        if not tf:
            return
        for term in tf:
            self.df[term] += 1
        self.chunks.append({
            "text": text, "courseSlug": slug, "courseTitle": course_title,
            "moduleTitle": module_title, "lessonTitle": lesson_title,
            "lessonId": lesson_id, "tf": tf, "len": sum(tf.values()),
        })

    def search(self, question: str, course_slug: str | None = None,
               top_k: int = 5) -> list[tuple[float, dict[str, Any]]]:
        terms = _tokens(question)
        if not terms or not self.chunks:
            return []
        n = len(self.chunks)
        idf = {t: math.log(1 + (n - self.df.get(t, 0) + 0.5) / (self.df.get(t, 0) + 0.5))
               for t in set(terms)}
        scored: list[tuple[float, dict[str, Any]]] = []
        for chunk in self.chunks:
            if course_slug and chunk["courseSlug"] != course_slug:
                continue
            score = 0.0
            for t in terms:
                f = chunk["tf"].get(t, 0)
                if f:
                    score += idf[t] * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * chunk["len"] / self.avg_len))
            if score > 0:
                scored.append((score, chunk))
        scored.sort(key=lambda x: x[0], reverse=True)
        if not scored and course_slug:  # scoped miss -> global search
            return self.search(question, None, top_k)
        # Keep only chunks reasonably close to the best hit (relevance guard).
        if scored:
            best = scored[0][0]
            scored = [s for s in scored if s[0] >= best * 0.35]
        # One chunk per lesson keeps sources diverse.
        out, seen = [], set()
        for score, chunk in scored:
            key = (chunk["courseSlug"], chunk["lessonId"], chunk["lessonTitle"])
            if key in seen and len(out) >= 2:
                continue
            seen.add(key)
            out.append((score, chunk))
            if len(out) >= top_k:
                break
        return out


_index: _Index | None = None
_lock = threading.Lock()


def get_index() -> _Index:
    global _index
    if _index is None:
        with _lock:
            if _index is None:
                idx = _Index()
                try:
                    idx.build()
                except Exception:
                    _log.exception("local RAG index build failed")
                _index = idx
    return _index


def local_rag_stats() -> dict[str, Any]:
    idx = get_index()
    return {"chunks": len(idx.chunks), "courses": len(idx.courses)}


def _best_sentences(question: str, chunks: list[dict[str, Any]], limit: int = 6) -> list[tuple[int, str]]:
    terms = set(_tokens(question))
    ranked: list[tuple[float, int, str]] = []
    for i, chunk in enumerate(chunks, 1):
        for sent in re.split(r"(?<=[.!?])\s+", chunk["text"]):
            s = sent.strip()
            if not (40 <= len(s) <= 340):
                continue
            hits = sum(1 for t in terms if t in s.lower())
            if hits:
                ranked.append((hits + (1.0 / i), i, s))
    ranked.sort(key=lambda x: x[0], reverse=True)
    out, seen = [], set()
    for _, i, s in ranked:
        key = s.lower()[:80]
        if key in seen:
            continue
        seen.add(key)
        out.append((i, s))
        if len(out) >= limit:
            break
    return out


def local_rag_answer(req: Any) -> dict[str, Any] | None:
    """Grounded answer from KaizenQ data, or None when our data has no match.

    Study-tool JSON requests return None so the LLM path (and the frontend's
    deterministic lesson fallback) handle them.
    """
    question = str(getattr(req, "question", "") or "").strip()
    if not question or "ONLY valid JSON" in question:
        return None
    idx = get_index()
    hits = idx.search(question, getattr(req, "course_slug", None))
    lesson_excerpt = _clean(str(getattr(req, "lesson_content", "") or ""))
    if not hits and len(lesson_excerpt) < 120:
        return None
    # Require a real keyword match, not a stray common word.
    if hits and hits[0][0] < 1.2 and len(lesson_excerpt) < 120:
        return None

    chunks = [c for _, c in hits]
    if len(lesson_excerpt) >= 120:
        chunks = [{
            "text": lesson_excerpt[:1800], "courseSlug": getattr(req, "course_slug", "") or "",
            "courseTitle": "Current lesson", "moduleTitle": "",
            "lessonTitle": getattr(req, "lesson_title", "") or "Current lesson",
            "lessonId": "",
        }] + chunks[:4]

    sources = [{
        "index": i, "courseSlug": c["courseSlug"], "courseTitle": c["courseTitle"],
        "moduleTitle": c["moduleTitle"], "lessonTitle": c["lessonTitle"],
        "lessonId": c["lessonId"],
    } for i, c in enumerate(chunks, 1)]

    mode = str(getattr(req, "mode", "tutor") or "tutor")
    telugu = str(getattr(req, "language_style", "")) in ("simple_telugu_mix", "te")
    sentences = _best_sentences(question, chunks)

    if mode == "quiz":
        lines = ["Quiz time — KaizenQ lesson nunchi ne questions:" if telugu
                 else "Quiz time — questions from your KaizenQ lessons:"]
        for n, (src, s) in enumerate(sentences[:3], 1):
            term = next((t for t in _tokens(question) if t in s.lower()), "")
            blanked = re.sub(re.escape(term), "______", s, count=1, flags=re.I) if term else s
            lines.append(f"\n{n}. Fill in the blank [{src}]: {blanked}")
        lines.append("\nAnswers: " + ", ".join(
            f"{n}. {next((t for t in _tokens(question) if t in s.lower()), 'see lesson')}"
            for n, (_, s) in enumerate(sentences[:3], 1)))
    elif mode == "interview":
        lines = ["Interview-ready points from KaizenQ lessons:"]
        for src, s in sentences[:5]:
            lines.append(f"- {s} [{src}]")
        lines.append("\nFollow-up to practise: explain this with one real project example.")
    else:
        intro = ("Sare, mana KaizenQ lesson data nunchi simple ga cheptanu:"
                 if telugu else "From your KaizenQ course material:")
        lines = [intro]
        if sentences:
            for n, (src, s) in enumerate(sentences, 1):
                lines.append(f"{n}. {s} [{src}]")
        else:
            for i, c in enumerate(chunks[:3], 1):
                lines.append(f"{i}. {c['text'][:300]} [{i}]")
        top = chunks[0]
        lines.append(
            f"\nNext step: open \"{top['lessonTitle']}\" in {top['courseTitle']} "
            "and try one small example yourself.")
        lines.append("Check question: can you explain the first point in your own words?")

    return {
        "success": True,
        "answer": "\n".join(lines),
        "provider": "kaizenq-rag-local",
        "mode": mode,
        "sources": sources,
    }
