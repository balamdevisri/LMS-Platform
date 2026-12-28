"""KaizenQ LLM v1: own tokenizer + own neural LM + own RAG, trained on
KaizenQ course data. Zero API cost, works when external LLMs are down."""
from .corpus import build_chunks, load_courses, iter_lessons, instruction_dataset
from .rag import HybridIndex, compose_answer, tokens
from .tokenizer import BPETokenizer

__version__ = "1.0.0"
__all__ = ["build_chunks", "load_courses", "iter_lessons", "instruction_dataset",
           "HybridIndex", "compose_answer", "tokens", "BPETokenizer"]
