"""Answer-quality regression tests (2026-12-28 live audit).

Live tutor answers were stitching lesson-template boilerplate
("Learning Objectives...", "Concept Flowchart Why This Lesson Matters...",
module headings, practice tasks) and burying the definition. Comparison
questions ("difference between X and Y") returned no-match because
"difference/between" counted as topic words in the relevance guard.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kaizenq_llm.rag import HybridIndex, _best_sentences, compose_answer, tokens  # noqa: E402


def _chunk(text, lesson="Lesson", course="Course", slug="course"):
    return {"text": text, "courseSlug": slug, "courseTitle": course,
            "moduleTitle": "Module", "lessonTitle": lesson, "lessonId": "l1"}


RAG_CHUNK = _chunk(
    "Learning Objectives - Explain The RAG Flow in your own words and give "
    "one practical use. Grounding and Citations Concept Flowchart Why This "
    "Lesson Matters RAG retrieves relevant document chunks and asks the "
    "model to answer only from them, with citations. RAG Evaluation and "
    "Failure Modes Concept Flowchart Why This Lesson Matters Measure "
    "retrieval and generation separately, or you will fix the wrong layer.",
    lesson="Why RAG? Grounding and Citations", course="Generative AI")


def test_boilerplate_never_in_answer():
    ans = compose_answer("What is RAG in simple words?", [(1.0, RAG_CHUNK)])
    text = ans["answer"]
    assert "Learning Objectives" not in text
    assert "Concept Flowchart" not in text
    assert "Why This Lesson Matters" not in text
    assert "retrieves relevant document chunks" in text


def test_definition_sentence_first():
    chunk = _chunk(
        "Module 4: Basic Kubernetes Objects and Pods 4.1 Introduction to "
        "Pods A Pod is the smallest deployable unit in Kubernetes. "
        "Harden cluster security using RBAC and Pod Security Standards "
        "for every Kubernetes workload in production clusters today.",
        lesson="Module 4 - Complete Notes", course="Kubernetes")
    sents = _best_sentences("What is a Kubernetes pod?", [chunk])
    assert sents and "smallest deployable unit" in sents[0][1]
    assert not sents[0][1].startswith("Module")


def test_questions_and_code_not_answers():
    chunk = _chunk(
        "What is the difference between git reset and git revert? "
        "Git rebase moves or reapplies commits on top of another branch "
        "so history stays linear for the whole team to read easily. "
        "Example: function Welcome(){ return( <h1>Welcome</h1> ); } "
        "export default Welcome; Supports Hooks and less code overall.",
        lesson="Git Notes", course="Git")
    sents = _best_sentences("What is Git rebase?", [chunk])
    joined = " ".join(s for _, s in sents)
    assert "reapplies commits" in joined
    assert "git reset and git revert?" not in joined
    assert "function Welcome" not in joined


def test_comparison_words_not_topic_terms():
    terms = tokens("What is the difference between list and tuple in Python?")
    assert "difference" not in terms and "between" not in terms
    assert "list" in terms and "tuple" in terms and "python" in terms


def test_indian_spelling_expands():
    assert "normalization" in tokens("What is normalisation in DBMS?")


def test_search_comparison_question_matches():
    chunks = [
        _chunk("A list is mutable and a tuple is immutable in Python, so "
               "choose a tuple for fixed data and a list for changing data.",
               lesson="Lists and Tuples", course="Python", slug="python"),
        _chunk("CSS styles web pages with colors, layout and fonts for "
               "every screen size and device a student will ever use.",
               lesson="CSS Basics", course="Web", slug="web"),
    ]
    idx = HybridIndex([dict(c) for c in chunks])
    hits = idx.search("What is the difference between list and tuple in Python?")
    assert hits and hits[0][1]["lessonTitle"] == "Lists and Tuples"


def test_no_duplicate_sentences():
    chunk = _chunk(
        "Prompt Versioning Store prompts in git with changelogs so every "
        "prompt change is tracked and reviewed by the team carefully. "
        "- Prompt Versioning — Store prompts in git with changelogs so "
        "every prompt change is tracked and reviewed by the team carefully.",
        lesson="Prompt Debugging", course="Generative AI")
    sents = _best_sentences("What is prompt engineering versioning?", [chunk])
    assert len(sents) == 1


if __name__ == "__main__":
    for name, fn in sorted(dict(globals()).items()):
        if name.startswith("test_"):
            fn()
            print("PASS", name)
    print("All answer-quality tests passed.")
