# KaizenQ LLM + RAG v1 — Own Model, Own Data

Built 28 Dec 2026 for KaizenQ LMS (Shaivika Groups). Zero API cost.
Works even when Gemini/external LLMs are down or quota-limited.

## Honest truth first
Training a ChatGPT/Gemini-class foundation LLM from scratch needs
thousands of GPUs and trillions of tokens — no company our size does that.
What we built instead is the correct, ownable stack:

1. **Own BPE tokenizer** — trained only on KaizenQ course text.
2. **Own Neural LM** — a neural language model trained from scratch
   (NumPy, CPU) on KaizenQ lessons. It learns KaizenQ's language,
   scores fluency, and generates KaizenQ-style text.
3. **Own RAG engine v2** — hybrid BM25 + TF-IDF retrieval with
   reciprocal-rank fusion, MMR diversity, query expansion
   (ml→machine learning, js→javascript, rag→retrieval augmented generation),
   grounded answers with [1][2] citations. It answers only from
   KaizenQ data; no match = honest no-match, never invented facts.
4. **Instruction dataset** — extractive Q/A pairs from every lesson,
   ready to fine-tune a small open transformer later on free GPU
   (Colab/Kaggle) when we choose. That is Phase 2.

Production order in AI Assistant/Tutor: KaizenQ LLM+RAG first
(instant, free, cited) → Gemini only for questions our data
does not cover.

## Train (reproduce)
```bash
python3 train.py --courses-dir <repo>/frontend/public/courses-json
```
Outputs: `artifacts/tokenizer.json`, `artifacts/neural_lm.npz`,
`artifacts/metrics.json`, `data/instruction_dataset.jsonl`.

## Ask (demo)
```bash
python3 ask.py --courses-dir <repo>/frontend/public/courses-json "What is RAG?"
```

## Files
- `kaizenq_llm/corpus.py` — course JSON → lessons/chunks/instruction data
- `kaizenq_llm/tokenizer.py` — own BPE tokenizer
- `kaizenq_llm/neural_lm.py` — own neural LM (train/generate/perplexity)
- `kaizenq_llm/rag.py` — hybrid retrieval + cited answer composer
- `tests/` — unit tests (tokenizer, LM learning, RAG citations)

## Phase 2 (next, free)
1. Merge PR #106 + this engine, redeploy Render (ai-python) + Vercel.
2. Fine-tune a 0.5–1.5B open model on `instruction_dataset.jsonl`
   on free GPU; serve quantized. Same RAG in front for citations.
3. Add student feedback loop: thumbs up/down → weekly retrain data.
4. Telugu-mix instruction pairs from real student questions.
