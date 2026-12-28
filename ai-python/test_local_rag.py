import sys
import types
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import local_rag  # noqa: E402


def _req(question, **kw):
    base = dict(course_slug=None, lesson_title="", lesson_content="",
                mode="tutor", language_style="english")
    base.update(kw)
    return types.SimpleNamespace(question=question, **base)


def test_local_rag_answers_from_course_data():
    stats = local_rag.local_rag_stats()
    assert stats["chunks"] > 100
    assert stats["courses"] >= 12
    result = local_rag.local_rag_answer(_req("What is a qubit? Explain simply."))
    assert result is not None
    assert result["provider"] == "kaizenq-rag-local"
    assert result["sources"]
    assert "[1]" in result["answer"]


def test_local_rag_no_match_returns_none():
    assert local_rag.local_rag_answer(_req("zxqw vbnm asdfgh qwertyuiop")) is None


def test_local_rag_json_request_defers_to_llm():
    assert local_rag.local_rag_answer(
        _req("Create notes. Return ONLY valid JSON, no markdown fences.")) is None
