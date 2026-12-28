"""KaizenQ corpus builder: own course JSON -> clean lessons + chunks.

Stdlib only. This is the training/retrieval data for KaizenQ LLM v1.
No student personal data is read: only published course content.
"""
from __future__ import annotations
import json, re
from pathlib import Path
from typing import Any

TEXT_FIELDS = ("content", "readingContent", "notes", "conceptTheory", "description")
SKIP = {"index.json", "internships.json"}

def clean(text: str) -> str:
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", text or "")
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"```.*?```", " ", text, flags=re.S)
    text = re.sub(r"[#>*_`|●•]", " ", text)
    text = re.sub(r"-{2,}", " ", text)
    return re.sub(r"\s+", " ", text).strip()

def lesson_text(lesson: dict) -> str:
    cands = [clean(str(lesson.get(f) or "")) for f in TEXT_FIELDS]
    cands = [c for c in cands if len(c) > 80]
    if not cands:
        return ""
    main = max(cands, key=len)
    for c in cands:
        if c is not main and c[:200] not in main and len(c) > 300:
            main += " " + c
    return main

def load_courses(courses_dir: str | Path) -> list[dict[str, Any]]:
    out = []
    for path in sorted(Path(courses_dir).glob("*.json")):
        if path.name in SKIP:
            continue
        try:
            course = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            continue
        if isinstance(course, dict):
            course.setdefault("slug", path.stem)
            out.append(course)
    return out

def iter_lessons(courses: list[dict]) -> list[dict[str, Any]]:
    lessons, seen = [], set()
    for course in courses:
        slug = str(course.get("slug") or "")
        title = str(course.get("title") or slug)
        overview = clean(" ".join(filter(None, [
            str(course.get("description") or ""),
            " ".join(map(str, course.get("learningOutcomes") or [])),
            "Skills: " + ", ".join(map(str, course.get("skills") or [])),
        ])))
        if len(overview) > 80:
            lessons.append({"courseSlug": slug, "courseTitle": title,
                            "moduleTitle": "Course overview", "lessonTitle": title,
                            "lessonId": slug, "text": overview})
        for module in course.get("modules") or []:
            if not isinstance(module, dict):
                continue
            mt = str(module.get("title") or "")
            for lesson in list(module.get("lessons") or []) + list(module.get("topics") or []):
                if not isinstance(lesson, dict):
                    continue
                text = lesson_text(lesson)
                if not text:
                    continue
                lid = str(lesson.get("id") or lesson.get("lessonId") or lesson.get("title") or "")
                key = f"{slug}|{lid}|{text[:200]}"
                if key in seen:
                    continue
                seen.add(key)
                lessons.append({"courseSlug": slug, "courseTitle": title,
                                "moduleTitle": mt,
                                "lessonTitle": str(lesson.get("title") or mt),
                                "lessonId": lid, "text": text})
    return lessons

def split_chunks(text: str, size: int = 900, overlap_sentences: int = 1) -> list[str]:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()]
    chunks, buf = [], []
    length = 0
    for s in sentences:
        if length + len(s) + 1 > size and buf:
            chunks.append(" ".join(buf))
            buf = buf[-overlap_sentences:] if overlap_sentences else []
            length = sum(len(x) + 1 for x in buf)
        buf.append(s); length += len(s) + 1
    if buf:
        chunks.append(" ".join(buf))
    return [c for c in chunks if len(c) >= 60]

KB_SLUG = "kaizenq-knowledge-base"
KB_TITLE = "KaizenQ Knowledge Base"

def kb_chunks(kb_path: str | Path | None) -> list[dict]:
    """Extra knowledge base entries -> searchable chunks.

    Original simple-English entries (definition + real-world example +
    key points) supplementing course lessons for topics students ask
    that lessons cover thinly (2026-12-28). Clearly labelled as
    KaizenQ Knowledge Base so citations never pretend to be a lesson;
    ranking prefers real course material when both match (rag.py).
    """
    if not kb_path or not Path(kb_path).is_file():
        return []
    try:
        doc = json.loads(Path(kb_path).read_text(encoding="utf-8"))
    except Exception:
        return []
    entries = doc.get("entries") if isinstance(doc, dict) else doc
    chunks = []
    for e in entries or []:
        if not isinstance(e, dict) or not e.get("topic") or not e.get("definition"):
            continue
        topic = str(e["topic"]).strip()
        points = "; ".join(str(x).strip() for x in (e.get("key_points") or []) if str(x).strip())
        text = f"{topic} \u2014 Definition: {str(e['definition']).strip()}"
        if e.get("example"):
            text += f" Real-World Example {str(e['example']).strip()}"
        if points:
            text += f" Key points: {points}."
        chunks.append({"courseSlug": KB_SLUG, "courseTitle": KB_TITLE,
                       "moduleTitle": str(e.get("category") or "Knowledge Base"),
                       "lessonTitle": topic,
                       "lessonId": "kb-" + re.sub(r"[^a-z0-9]+", "-", topic.lower()).strip("-"),
                       "text": clean(text)})
    return chunks

def build_chunks(courses_dir: str | Path,
                 kb_path: str | Path | None = None) -> tuple[list[dict], dict]:
    courses = load_courses(courses_dir)
    lessons = iter_lessons(courses)
    chunks = []
    for lesson in lessons:
        for piece in split_chunks(lesson["text"]):
            chunks.append({**{k: lesson[k] for k in
                              ("courseSlug", "courseTitle", "moduleTitle", "lessonTitle", "lessonId")},
                           "text": piece})
    kb = kb_chunks(kb_path)
    chunks.extend(kb)
    stats = {"courses": len(courses), "lessons": len(lessons), "chunks": len(chunks),
             "kb_entries": len(kb),
             "chars": sum(len(l["text"]) for l in lessons)}
    return chunks, stats

def instruction_dataset(lessons: list[dict]) -> list[dict]:
    """Extractively-built instruction pairs for future fine-tuning.
    Question from lesson title, answer = first grounded sentences. No invented facts."""
    rows = []
    for l in lessons:
        if l["moduleTitle"] == "Course overview":
            q = f"What will I learn in {l['courseTitle']}?"
        else:
            q = f"Explain {l['lessonTitle']} simply with an example."
        sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", l["text"]) if 40 <= len(s.strip()) <= 340]
        if len(sents) < 2:
            continue
        rows.append({"instruction": q, "input": f"Course: {l['courseTitle']} | Module: {l['moduleTitle']}",
                     "output": " ".join(sents[:4]),
                     "source": {"courseSlug": l["courseSlug"], "lessonTitle": l["lessonTitle"]}})
    return rows
