"""Pack the local vector index neighbour map for startup.

Usage: python build_vector_index.py
Reads the packed chunk index + extra knowledge base (same sources as
local_rag), builds the co-occurrence neighbour map and writes
data/vector_index.json.gz. Render loads it when present and otherwise
builds the same map in-process, so this file is an optimisation,
never a requirement. Zero cost, stdlib only.
"""
from pathlib import Path

from kaizenq_llm.rag import HybridIndex
from local_rag import _load_chunks, _with_extra_kb


def main() -> None:
    here = Path(__file__).resolve().parent
    chunks = _with_extra_kb(_load_chunks())
    if not chunks:
        raise SystemExit("no chunks found to index")
    index = HybridIndex([dict(c) for c in chunks])
    out = here / "data" / "vector_index.json.gz"
    index.vector.pack(out)
    print(index.vector_stats(), "->", out)


if __name__ == "__main__":
    main()
