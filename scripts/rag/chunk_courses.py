#!/usr/bin/env python3
"""Phase 1: chunk KaizenQ course JSON lessons for RAG.

Reads frontend/public/courses-json/*.json (16 courses; index/internships
skipped), extracts lesson text, splits into ~800-char chunks with overlap,
writes scripts/rag/chunks.json (gitignored output) and prints counts.

Usage: python3 scripts/rag/chunk_courses.py [--out PATH] [--size 800] [--overlap 120]
"""
from __future__ import annotations
import argparse, hashlib, json, re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
COURSES_DIR = ROOT / "frontend" / "public" / "courses-json"
SKIP = {"index.json", "internships.json"}
TEXT_FIELDS = ("content", "readingContent", "notes", "conceptTheory", "description")

def clean(text: str) -> str:
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", text)          # images
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)       # links -> text
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()

def lesson_text(lesson: dict) -> str:
    # content/readingContent/notes often duplicate each other; keep longest,
    # append other fields only if substantially different.
    cands = [clean(str(lesson.get(f) or "")) for f in TEXT_FIELDS]
    cands = [c for c in cands if len(c) > 80]
    if not cands:
        return ""
    main = max(cands, key=len)
    for c in cands:
        if c is not main and c[:200] not in main and len(c) > 300:
            main += "\n\n" + c
    return main

def split_chunks(text: str, size: int, overlap: int) -> list[str]:
    # Split on headings/paragraphs first, then hard-split long blocks.
    blocks = re.split(r"\n(?=#{1,4} )|\n\n+", text)
    pieces: list[str] = []
    for b in blocks:
        b = b.strip()
        if not b:
            continue
        while len(b) > size:
            cut = b.rfind(". ", 0, size)
            if cut < size * 0.5:
                cut = b.rfind(" ", 0, size)
            if cut <= 0:
                cut = size
            pieces.append(b[:cut].strip())
            b = b[max(0, cut - overlap):].strip()
        if b:
            pieces.append(b)
    # Merge tiny neighbours up to size.
    merged: list[str] = []
    for p in pieces:
        if merged and len(merged[-1]) + len(p) + 2 <= size:
            merged[-1] += "\n\n" + p
        else:
            merged.append(p)
    return [m for m in merged if len(m) >= 60]

def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(Path(__file__).parent / "chunks.json"))
    ap.add_argument("--size", type=int, default=800)
    ap.add_argument("--overlap", type=int, default=120)
    args = ap.parse_args()

    chunks: list[dict] = []
    seen_lessons: set[str] = set()
    for path in sorted(COURSES_DIR.glob("*.json")):
        if path.name in SKIP:
            continue
        course = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(course, dict):
            continue
        course_id = str(course.get("id") or path.stem)
        slug = str(course.get("slug") or path.stem)
        for module in course.get("modules") or []:
            module_title = str(module.get("title") or "")
            lessons = list(module.get("lessons") or []) + list(module.get("topics") or [])
            for lesson in lessons:
                if not isinstance(lesson, dict):
                    continue
                text = lesson_text(lesson)
                if not text:
                    continue
                lesson_id = str(lesson.get("id") or lesson.get("lessonId") or lesson.get("title") or "")
                dedupe = hashlib.sha1((slug + lesson_id + text[:500]).encode()).hexdigest()
                if dedupe in seen_lessons:
                    continue
                seen_lessons.add(dedupe)
                lesson_title = str(lesson.get("title") or module_title)
                for i, piece in enumerate(split_chunks(text, args.size, args.overlap)):
                    cid = hashlib.sha1(f"{slug}|{lesson_id}|{i}|{piece[:120]}".encode()).hexdigest()[:24]
                    chunks.append({
                        "id": cid,
                        "courseId": course_id,
                        "courseSlug": slug,
                        "courseTitle": str(course.get("title") or slug),
                        "moduleTitle": module_title,
                        "lessonId": lesson_id,
                        "lessonTitle": lesson_title,
                        "chunkIndex": i,
                        "text": piece,
                        "charCount": len(piece),
                    })
    out = Path(args.out)
    out.write_text(json.dumps(chunks, ensure_ascii=False), encoding="utf-8")
    counts = Counter(c["courseSlug"] for c in chunks)
    print(f"Courses: {len(counts)}  Lessons: {len(seen_lessons)}  Chunks: {len(chunks)}")
    for slug, n in sorted(counts.items()):
        print(f"  {slug}: {n}")
    print(f"Wrote {out} ({out.stat().st_size/1024:.0f} KB)")

if __name__ == "__main__":
    main()
