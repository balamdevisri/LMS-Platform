"""KaizenQ Neural LM v1 — own small language model, trained from scratch
on KaizenQ course text with NumPy (no external LLM, no API key).

Architecture (Bengio-style neural LM, the ancestor of transformer LMs):
  BPE tokens -> embedding (context window) -> tanh hidden -> next-token softmax.
It learns KaizenQ's own language. In production it scores/reranks RAG
sentences for fluency and expands queries; grounded answers come from RAG
retrieval so the tutor never invents facts. A transformer fine-tune path
using the exported instruction dataset is documented in README.md.
"""
from __future__ import annotations
import numpy as np

class NeuralLM:
    def __init__(self, vocab_size: int, context: int = 8, emb_dim: int = 48,
                 hidden: int = 128, seed: int = 42):
        rng = np.random.default_rng(seed)
        self.vocab_size, self.context, self.emb_dim, self.hidden = vocab_size, context, emb_dim, hidden
        s = lambda *shape: (rng.standard_normal(shape) * 0.05).astype(np.float32)
        self.E = s(vocab_size, emb_dim)
        self.W1 = s(context * emb_dim, hidden); self.b1 = np.zeros(hidden, np.float32)
        self.W2 = s(hidden, vocab_size); self.b2 = np.zeros(vocab_size, np.float32)
        self.params = [self.E, self.W1, self.b1, self.W2, self.b2]

    def _forward(self, X: np.ndarray):
        emb = self.E[X].reshape(len(X), -1)               # (B, C*D)
        h_pre = emb @ self.W1 + self.b1
        h = np.tanh(h_pre)
        logits = h @ self.W2 + self.b2
        return emb, h, logits

    def loss_and_grads(self, X: np.ndarray, y: np.ndarray):
        B = len(X)
        emb, h, logits = self._forward(X)
        logits = logits - logits.max(axis=1, keepdims=True)
        exp = np.exp(logits); probs = exp / exp.sum(axis=1, keepdims=True)
        loss = -np.log(probs[np.arange(B), y] + 1e-9).mean()
        dlogits = probs.copy(); dlogits[np.arange(B), y] -= 1; dlogits /= B
        dW2 = h.T @ dlogits; db2 = dlogits.sum(0)
        dh = (dlogits @ self.W2.T) * (1 - h ** 2)
        dW1 = emb.T @ dh; db1 = dh.sum(0)
        demb = (dh @ self.W1.T).reshape(B, self.context, self.emb_dim)
        dE = np.zeros_like(self.E)
        np.add.at(dE, X.reshape(-1), demb.reshape(-1, self.emb_dim))
        return float(loss), [dE, dW1, db1, dW2, db2]

    def train(self, ids: np.ndarray, steps: int = 2000, batch: int = 128,
              lr: float = 3e-3, val_ids: np.ndarray | None = None, log_every: int = 250):
        rng = np.random.default_rng(7)
        m = [np.zeros_like(p) for p in self.params]
        v = [np.zeros_like(p) for p in self.params]
        history = []
        max_start = len(ids) - self.context - 1
        for step in range(1, steps + 1):
            starts = rng.integers(0, max_start, size=batch)
            X = np.stack([ids[s:s + self.context] for s in starts])
            y = ids[starts + self.context]
            loss, grads = self.loss_and_grads(X, y)
            for i, (p, g) in enumerate(zip(self.params, grads)):
                g = np.clip(g, -5, 5)
                m[i] = 0.9 * m[i] + 0.1 * g
                v[i] = 0.999 * v[i] + 0.001 * g * g
                mh = m[i] / (1 - 0.9 ** step); vh = v[i] / (1 - 0.999 ** step)
                p -= (lr * mh / (np.sqrt(vh) + 1e-8)).astype(np.float32)
            if step % log_every == 0 or step == 1:
                row = {"step": step, "loss": round(loss, 4),
                       "train_ppl": round(float(np.exp(loss)), 1)}
                if val_ids is not None and len(val_ids) > self.context + 100:
                    row["val_ppl"] = round(self.perplexity(val_ids, samples=400), 1)
                history.append(row); print(row, flush=True)
        return history

    def perplexity(self, ids: np.ndarray, samples: int = 1000) -> float:
        rng = np.random.default_rng(3)
        starts = rng.integers(0, len(ids) - self.context - 1, size=min(samples, len(ids) - self.context - 1))
        X = np.stack([ids[s:s + self.context] for s in starts]); y = ids[starts + self.context]
        loss, _ = self.loss_and_grads(X, y)
        return float(np.exp(loss))

    def next_token_probs(self, context_ids: list[int]) -> np.ndarray:
        ctx = ([0] * self.context + list(context_ids))[-self.context:]
        _, _, logits = self._forward(np.array([ctx]))
        logits = logits[0] - logits[0].max()
        exp = np.exp(logits); return exp / exp.sum()

    def generate(self, prompt_ids: list[int], max_new: int = 40, temperature: float = 0.8,
                 top_k: int = 20, seed: int = 1) -> list[int]:
        rng = np.random.default_rng(seed)
        ids = list(prompt_ids)
        for _ in range(max_new):
            probs = self.next_token_probs(ids)
            probs = probs ** (1.0 / max(temperature, 1e-6)); probs /= probs.sum()
            top = np.argpartition(probs, -top_k)[-top_k:]
            p = probs[top] / probs[top].sum()
            nxt = int(rng.choice(top, p=p))
            if nxt == 3:  # <eos>
                break
            ids.append(nxt)
        return ids

    def save(self, path: str) -> None:
        np.savez_compressed(path, E=self.E, W1=self.W1, b1=self.b1, W2=self.W2, b2=self.b2,
                            meta=np.array([self.vocab_size, self.context, self.emb_dim, self.hidden]))

    @classmethod
    def load(cls, path: str) -> "NeuralLM":
        d = np.load(path); vocab, ctx, emb, hid = [int(x) for x in d["meta"]]
        obj = cls(vocab, ctx, emb, hid)
        obj.E, obj.W1, obj.b1, obj.W2, obj.b2 = d["E"], d["W1"], d["b1"], d["W2"], d["b2"]
        obj.params = [obj.E, obj.W1, obj.b1, obj.W2, obj.b2]
        return obj
