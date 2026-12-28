#!/usr/bin/env python3
"""Regenerate the packed RAG chunk index from current course JSON.

The Render service deploys only ai-python/, so it cannot read
frontend/public/courses-json at runtime; it loads
data/kaizenq_chunks.json instead. That packed file must be regenerated
whenever course content changes, or the tutor answers from stale text
(2026-12-28: the packed index predated the PR #110 "Definition:" lines,
so definition-first scoring had no definitions to promote).

Usage:
    python ai-python/build_chunk_index.py \
        --courses-dir frontend/public/courses-json
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from kaizenq_llm.corpus import build_chunks

ROOT = Path(__file__).resolve().parent


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--courses-dir", required=True)
    ap.add_argument("--out", default=str(ROOT / "data" / "kaizenq_chunks.json"))
    ap.add_argument("--kb", default=str(ROOT / "data" / "extra_knowledge_base.json"),
                    help="extra knowledge base JSON appended to the index")
    args = ap.parse_args()

    chunks, stats = build_chunks(args.courses_dir, kb_path=args.kb)
    if not chunks:
        raise SystemExit(f"no chunks built from {args.courses_dir!r}; refusing to write")
    definitions = sum(c["text"].lower().count("definition:") for c in chunks)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(chunks, ensure_ascii=False, separators=(",", ":")),
                   encoding="utf-8")
    print(json.dumps({**stats, "definition_lines": definitions,
                      "out": str(out), "bytes": out.stat().st_size}, indent=2))


if __name__ == "__main__":
    main()
