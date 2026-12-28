"""KaizenQ RAG v2 — hybrid retrieval over own course data.

BM25 (exact terms) + TF-IDF cosine (topic match) -> reciprocal-rank fusion
-> MMR diversity -> grounded, cited answer composition. Stdlib only,
no network, no API key, zero cost per question.
"""
from __future__ import annotations
import math, re
from collections import Counter, defaultdict
from typing import Any

STOP = {"what","is","a","an","the","explain","simply","with","example","how","why",
        "when","where","which","give","tell","about","in","of","to","for","and","or",
        "please","me","i","do","does","can","you","kaizenq","course","lesson","topic"}
TOKEN = re.compile(r"[a-z0-9][a-z0-9+#.]{1,}")
SYNONYMS = {  # query expansion from KaizenQ teaching vocabulary
    "ml": ["machine", "learning"], "ai": ["artificial", "intelligence"],
    "js": ["javascript"], "db": ["database"], "dsa": ["data", "structures", "algorithms"],
    "oop": ["object", "oriented"], "oops": ["object", "oriented"],
    "rag": ["retrieval", "augmented", "generation"], "llm": ["large", "language", "model"],
    "k8s": ["kubernetes"], "nlp": ["natural", "language", "processing"],
}

def tokens(text: str) -> list[str]:
    out = []
    for t in TOKEN.findall((text or "").lower()):
        if t in STOP or (len(t) <= 2 and t not in SYNONYMS):
            continue
        out.append(t)
        out.extend(SYNONYMS.get(t, []))
    return out

class HybridIndex:
    def __init__(self, chunks: list[dict]):
        self.chunks = chunks
        self.df: Counter = Counter()
        self.postings: dict[str, list[int]] = defaultdict(list)
        for i, c in enumerate(chunks):
            weighted = c["text"] + " " + (c["lessonTitle"] + " ") * 3 + \
                       (c["moduleTitle"] + " ") * 2 + c["courseTitle"]
            tf = Counter(tokens(weighted))
            c["_tf"] = tf; c["_len"] = sum(tf.values()) or 1
            for term in tf:
                self.df[term] += 1
                self.postings[term].append(i)
        n = max(1, len(chunks))
        self.avg_len = sum(c["_len"] for c in chunks) / n
        self.idf = {t: math.log(1 + (n - d + 0.5) / (d + 0.5)) for t, d in self.df.items()}
        for c in chunks:  # TF-IDF vector norm
            c["_norm"] = math.sqrt(sum(( (1 + math.log(f)) * self.idf.get(t, 0)) ** 2
                                       for t, f in c["_tf"].items())) or 1.0

    def search(self, question: str, course_slug: str | None = None,
               top_k: int = 5) -> list[tuple[float, dict]]:
        terms = tokens(question)
        if not terms or not self.chunks:
            return []
        cand: set[int] = set()
        for t in set(terms):
            cand.update(self.postings.get(t, []))
        qtf = Counter(terms)
        qnorm = math.sqrt(sum(((1 + math.log(f)) * self.idf.get(t, 0)) ** 2
                              for t, f in qtf.items())) or 1.0
        scored = []
        for i in cand:
            c = self.chunks[i]
            if course_slug and c["courseSlug"] != course_slug:
                continue
            bm25 = cosine = 0.0
            for t in terms:
                f = c["_tf"].get(t, 0)
                if not f:
                    continue
                idf = self.idf.get(t, 0)
                bm25 += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * c["_len"] / self.avg_len))
                cosine += ((1 + math.log(qtf[t])) * idf) * ((1 + math.log(f)) * idf)
            cosine /= (qnorm * c["_norm"])
            if bm25 > 0:
                scored.append((bm25, cosine, c))
        if not scored and course_slug:
            return self.search(question, None, top_k)
        if not scored:
            return []
        # Relevance guard: top chunk must cover most of the student's own
        # words (synonyms count for their word). Prevents a rare stray word
        # ("unknown", "score") answering an unrelated question.
        raw = [t for t in TOKEN.findall(question.lower()) if t not in STOP and (len(t) > 2 or t in SYNONYMS)]
        if raw:
            groups = [{t, *SYNONYMS.get(t, [])} for t in dict.fromkeys(raw)]
            # IDF-weighted: a missing rare topic word ("cricket") counts
            # more than a missing common word ("basics").
            weights = [max([self.idf.get(t, math.log(1 + len(self.chunks))) for t in g])
                       for g in groups]
            def coverage(c):
                ct = set(c["_tf"])
                return sum(w for w, g in zip(weights, groups) if g & ct) / sum(weights)
            scored = [x for x in scored if coverage(x[2]) >= 0.65]
            if not scored:
                return []
            if len(groups) <= 2 and max(coverage(x[2]) for x in scored) < 1.0:
                return []
        # Reciprocal-rank fusion of the two rankings.
        by_bm = sorted(scored, key=lambda x: x[0], reverse=True)
        by_cos = sorted(scored, key=lambda x: x[1], reverse=True)
        rank_bm = {id(c): r for r, (_, _, c) in enumerate(by_bm)}
        rank_cos = {id(c): r for r, (_, _, c) in enumerate(by_cos)}
        fused = sorted(scored, key=lambda x: 1/(60+rank_bm[id(x[2])]) + 1/(60+rank_cos[id(x[2])]),
                       reverse=True)
        best_bm = by_bm[0][0]
        fused = [x for x in fused if x[0] >= best_bm * 0.30][:30]
        # MMR: relevance minus overlap with already-picked lessons.
        picked: list[tuple[float, dict]] = []
        picked_terms: list[set] = []
        while fused and len(picked) < top_k:
            best, best_score = None, -1e9
            for bm, cos, c in fused:
                rel = bm / best_bm + cos
                overlap = 0.0
                ct = set(c["_tf"])
                for pt in picked_terms:
                    overlap = max(overlap, len(ct & pt) / max(1, len(ct | pt)))
                score = 0.75 * rel - 0.25 * overlap
                if score > best_score:
                    best, best_score = (bm, c), score
            fused = [x for x in fused if x[2] is not best[1]]
            picked.append(best); picked_terms.append(set(best[1]["_tf"]))
        return picked

def _best_sentences(question: str, chunks: list[dict], limit: int = 6):
    terms = set(tokens(question))
    ranked = []
    for i, chunk in enumerate(chunks, 1):
        for sent in re.split(r"(?<=[.!?])\s+", chunk["text"]):
            s = sent.strip()
            if not (40 <= len(s) <= 340):
                continue
            hits = sum(1 for t in terms if t in s.lower())
            if hits:
                ranked.append((hits + 1.0 / i, i, s))
    ranked.sort(key=lambda x: x[0], reverse=True)
    out, seen = [], set()
    for _, i, s in ranked:
        if s.lower()[:80] in seen:
            continue
        seen.add(s.lower()[:80]); out.append((i, s))
        if len(out) >= limit:
            break
    return out

def compose_answer(question: str, hits: list[tuple[float, dict]], mode: str = "tutor",
                   language_style: str = "english", lesson_excerpt: str = "",
                   lesson_title: str = "") -> dict | None:
    chunks = [c for _, c in hits]
    if len(lesson_excerpt) >= 120:
        chunks = [{"text": lesson_excerpt[:1800], "courseSlug": "", "courseTitle": "Current lesson",
                   "moduleTitle": "", "lessonTitle": lesson_title or "Current lesson",
                   "lessonId": ""}] + chunks[:4]
    if not chunks:
        return None
    sources = [{"index": i, "courseSlug": c["courseSlug"], "courseTitle": c["courseTitle"],
                "moduleTitle": c["moduleTitle"], "lessonTitle": c["lessonTitle"],
                "lessonId": c["lessonId"]} for i, c in enumerate(chunks, 1)]
    telugu = language_style in ("simple_telugu_mix", "te")
    sentences = _best_sentences(question, chunks)
    if mode == "quiz":
        lines = ["Quiz time — KaizenQ lesson nunchi ne questions:" if telugu
                 else "Quiz time — questions from your KaizenQ lessons:"]
        chosen = sentences[:3]
        for n, (src, s) in enumerate(chosen, 1):
            term = next((t for t in tokens(question) if t in s.lower()), "")
            blanked = re.sub(re.escape(term), "______", s, count=1, flags=re.I) if term else s
            lines.append(f"\n{n}. Fill in the blank [{src}]: {blanked}")
        lines.append("\nAnswers: " + ", ".join(
            f"{n}. {next((t for t in tokens(question) if t in s.lower()), 'see lesson')}"
            for n, (_, s) in enumerate(chosen, 1)))
    elif mode == "interview":
        lines = ["Interview-ready points from KaizenQ lessons:"]
        lines += [f"- {s} [{src}]" for src, s in sentences[:5]]
        lines.append("\nFollow-up to practise: explain this with one real project example.")
    else:
        lines = ["Sare, mana KaizenQ lesson data nunchi simple ga cheptanu:" if telugu
                 else "From your KaizenQ course material:"]
        if sentences:
            lines += [f"{n}. {s} [{src}]" for n, (src, s) in enumerate(sentences, 1)]
        else:
            lines += [f"{i}. {c['text'][:300]} [{i}]" for i, c in enumerate(chunks[:3], 1)]
        top = chunks[0]
        lines.append(f"\nNext step: open \"{top['lessonTitle']}\" in {top['courseTitle']} "
                     "and try one small example yourself.")
        lines.append("Check question: can you explain the first point in your own words?")
    return {"success": True, "answer": "\n".join(lines), "provider": "kaizenq-llm-rag-v1",
            "mode": mode, "sources": sources}
