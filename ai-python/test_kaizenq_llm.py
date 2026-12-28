import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from kaizenq_llm.tokenizer import BPETokenizer
from kaizenq_llm.neural_lm import NeuralLM
from kaizenq_llm.rag import HybridIndex, compose_answer, tokens
from kaizenq_llm.corpus import split_chunks, instruction_dataset

TEXTS = ["machine learning is a part of artificial intelligence. " * 20,
         "a qubit is the basic unit of quantum information. " * 20,
         "react hooks let components use state and effects. " * 20]

def test_bpe_roundtrip():
    tok = BPETokenizer.train(TEXTS, vocab_size=300)
    ids = tok.encode("machine learning qubit")
    assert ids and "machine" in tok.decode(ids)

def test_neural_lm_learns():
    tok = BPETokenizer.train(TEXTS, vocab_size=300)
    ids = []
    for t in TEXTS:
        ids.extend(tok.encode(t, add_special=True))
    arr = np.array(ids * 4, dtype=np.int64)
    model = NeuralLM(len(tok.vocab), context=6, emb_dim=16, hidden=32)
    before = model.perplexity(arr, samples=200)
    model.train(arr, steps=60, batch=32, log_every=60)
    assert model.perplexity(arr, samples=200) < before
    assert len(model.generate(tok.encode("machine"), max_new=5)) > 1

def test_hybrid_rag_cited_answer():
    chunks = [
        {"text": "A qubit is the basic unit of quantum information and can exist in superposition of zero and one states.",
         "courseSlug": "quantum", "courseTitle": "Quantum", "moduleTitle": "Basics",
         "lessonTitle": "What is a Qubit", "lessonId": "q1"},
        {"text": "React hooks are functions that let function components use state and lifecycle features in React applications.",
         "courseSlug": "react", "courseTitle": "React", "moduleTitle": "Hooks",
         "lessonTitle": "React Hooks", "lessonId": "r1"},
    ]
    idx = HybridIndex([dict(c) for c in chunks])
    ans = compose_answer("What is a qubit?", idx.search("What is a qubit?"))
    assert ans and ans["sources"][0]["lessonTitle"] == "What is a Qubit"
    assert "[1]" in ans["answer"]
    assert idx.search("zzzzqqqq unknownterm") == []

def test_query_expansion_and_chunks():
    assert "javascript" in tokens("js basics")
    assert split_chunks("One sentence here. " * 60)
    rows = instruction_dataset([{"courseSlug": "x", "courseTitle": "X", "moduleTitle": "M",
                                 "lessonTitle": "Intro", "lessonId": "1",
                                 "text": "First grounded sentence is long enough to use here. "
                                         "Second grounded sentence is also long enough to use."}])
    assert rows and rows[0]["output"]
