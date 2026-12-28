"""KaizenQ own BPE tokenizer, trained on KaizenQ course text (stdlib only)."""
from __future__ import annotations
import json, re
from collections import Counter
from pathlib import Path

WORD = re.compile(r"[A-Za-z]+|[0-9]+|[^\sA-Za-z0-9]")
SPECIALS = ["<pad>", "<unk>", "<bos>", "<eos>", "<sep>"]

def _words(text: str) -> list[str]:
    return WORD.findall(text.lower())

class BPETokenizer:
    def __init__(self, vocab: dict[str, int] | None = None, merges: list[tuple[str, str]] | None = None):
        self.vocab = vocab or {t: i for i, t in enumerate(SPECIALS)}
        self.merges = merges or []
        self.ranks = {p: i for i, p in enumerate(self.merges)}
        self.inv = {i: t for t, i in self.vocab.items()}

    @classmethod
    def train(cls, texts: list[str], vocab_size: int = 4096) -> "BPETokenizer":
        counts: Counter = Counter()
        for t in texts:
            counts.update(_words(t))
        # Start from characters of frequent words.
        word_freq = {w: c for w, c in counts.items() if c >= 2}
        symbols: dict[str, tuple[str, ...]] = {w: tuple(list(w) + ["</w>"]) for w in word_freq}
        vocab = {t: i for i, t in enumerate(SPECIALS)}
        for w in symbols:
            for ch in set(w):
                if ch not in vocab:
                    vocab[ch] = len(vocab)
        if "</w>" not in vocab:
            vocab["</w>"] = len(vocab)
        merges: list[tuple[str, str]] = []
        while len(vocab) < vocab_size:
            pairs: Counter = Counter()
            for w, syms in symbols.items():
                f = word_freq[w]
                for a, b in zip(syms, syms[1:]):
                    pairs[(a, b)] += f
            if not pairs:
                break
            best, freq = pairs.most_common(1)[0]
            if freq < 3:
                break
            merges.append(best)
            merged = best[0] + best[1]
            vocab[merged] = len(vocab)
            for w, syms in list(symbols.items()):
                out, i = [], 0
                while i < len(syms):
                    if i < len(syms) - 1 and (syms[i], syms[i + 1]) == best:
                        out.append(merged); i += 2
                    else:
                        out.append(syms[i]); i += 1
                symbols[w] = tuple(out)
        return cls(vocab, merges)

    def _encode_word(self, word: str) -> list[str]:
        syms = list(word) + ["</w>"]
        while len(syms) > 1:
            pairs = [(self.ranks.get((a, b), 10 ** 9), i) for i, (a, b) in enumerate(zip(syms, syms[1:]))]
            rank, i = min(pairs)
            if rank == 10 ** 9:
                break
            syms = syms[:i] + [syms[i] + syms[i + 1]] + syms[i + 2:]
        return syms

    def encode(self, text: str, add_special: bool = False) -> list[int]:
        ids = [self.vocab["<bos>"]] if add_special else []
        for w in _words(text):
            for piece in self._encode_word(w):
                ids.append(self.vocab.get(piece, self.vocab["<unk>"]))
        if add_special:
            ids.append(self.vocab["<eos>"])
        return ids

    def decode(self, ids: list[int]) -> str:
        text = "".join(self.inv.get(i, "") for i in ids)
        return text.replace("</w>", " ").strip()

    def save(self, path: str | Path) -> None:
        Path(path).write_text(json.dumps({"vocab": self.vocab, "merges": self.merges}), encoding="utf-8")

    @classmethod
    def load(cls, path: str | Path) -> "BPETokenizer":
        d = json.loads(Path(path).read_text(encoding="utf-8"))
        return cls(d["vocab"], [tuple(m) for m in d["merges"]])
