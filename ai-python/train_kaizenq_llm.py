#!/usr/bin/env python3
"""Train KaizenQ LLM v1 on KaizenQ's own course data. Zero cost, CPU only.

Usage: python3 train.py --courses-dir <frontend/public/courses-json>
Outputs artifacts/: tokenizer.json, neural_lm.npz, metrics.json
          data/: instruction_dataset.jsonl
"""
from __future__ import annotations
import argparse, json, time
from pathlib import Path
import numpy as np
from kaizenq_llm.corpus import build_chunks, load_courses, iter_lessons, instruction_dataset
from kaizenq_llm.tokenizer import BPETokenizer
from kaizenq_llm.neural_lm import NeuralLM
from kaizenq_llm.rag import HybridIndex, compose_answer

ROOT = Path(__file__).resolve().parent

def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--courses-dir", required=True)
    ap.add_argument("--vocab-size", type=int, default=2048)
    ap.add_argument("--steps", type=int, default=2000)
    args = ap.parse_args()
    t0 = time.time()
    chunks, stats = build_chunks(args.courses_dir)
    lessons = iter_lessons(load_courses(args.courses_dir))
    print("corpus", stats, flush=True)

    texts = [l["lessonTitle"] + ". " + l["text"] for l in lessons]
    tok = BPETokenizer.train(texts, vocab_size=args.vocab_size)
    (ROOT / "artifacts").mkdir(exist_ok=True); (ROOT / "data").mkdir(exist_ok=True)
    tok.save(ROOT / "artifacts" / "tokenizer.json")
    print(f"tokenizer vocab={len(tok.vocab)} merges={len(tok.merges)} "
          f"({time.time()-t0:.0f}s)", flush=True)

    ids: list[int] = []
    for t in texts:
        ids.extend(tok.encode(t, add_special=True))
    ids_arr = np.array(ids, dtype=np.int64)
    split = int(len(ids_arr) * 0.95)
    print(f"tokens={len(ids_arr)} train={split} val={len(ids_arr)-split}", flush=True)

    model = NeuralLM(vocab_size=len(tok.vocab))
    params = sum(p.size for p in model.params)
    print(f"neural LM params={params:,}", flush=True)
    history = model.train(ids_arr[:split], steps=args.steps, val_ids=ids_arr[split:])
    model.save(str(ROOT / "artifacts" / "neural_lm.npz"))

    rows = instruction_dataset(lessons)
    with open(ROOT / "data" / "instruction_dataset.jsonl", "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")

    # Retrieval eval: query = lesson title, hit if same lesson in top-5.
    index = HybridIndex([dict(c) for c in chunks])
    sample = [l for l in lessons if l["moduleTitle"] != "Course overview"][::37][:40]
    hits_at_5 = hits_at_1 = 0
    lat = []
    for l in sample:
        s = time.time()
        res = index.search(f"Explain {l['lessonTitle']}", top_k=5)
        lat.append((time.time() - s) * 1000)
        titles = [c["lessonTitle"] for _, c in res]
        hits_at_5 += l["lessonTitle"] in titles
        hits_at_1 += bool(titles and titles[0] == l["lessonTitle"])
    metrics = {"corpus": stats, "vocab": len(tok.vocab), "merges": len(tok.merges),
               "tokens": int(len(ids_arr)), "params": int(params),
               "training": history,
               "final_val_ppl": history[-1].get("val_ppl") if history else None,
               "instruction_pairs": len(rows),
               "retrieval_eval": {"queries": len(sample),
                                  "hit_at_1": round(hits_at_1 / max(1, len(sample)), 3),
                                  "hit_at_5": round(hits_at_5 / max(1, len(sample)), 3),
                                  "avg_latency_ms": round(sum(lat) / max(1, len(lat)), 1)},
               "train_seconds": round(time.time() - t0)}
    (ROOT / "artifacts" / "metrics.json").write_text(json.dumps(metrics, indent=2))
    print(json.dumps(metrics, indent=2))

    for q in ["What is a qubit?", "Explain React hooks simply",
              "What is RAG in AI?", "How does Kubernetes pod work?"]:
        ans = compose_answer(q, index.search(q))
        print("\nQ:", q, "\n", ans["answer"][:600] if ans else "NO MATCH")
    prompt = tok.encode("machine learning is")
    print("\nNeural LM generation:", tok.decode(model.generate(prompt, max_new=30)))

if __name__ == "__main__":
    main()
