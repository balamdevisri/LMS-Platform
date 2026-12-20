import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent))
import main as ai_main  # noqa: E402

client = TestClient(ai_main.app)


def test_ai_tutor_accepts_context_history_and_modes(monkeypatch) -> None:
    monkeypatch.setattr(ai_main, "GEMINI_API_KEY", "")
    resp = client.post(
        "/ai/tutor",
        json={
            "question": "Explain how Kubernetes Pods restart on crash",
            "course_slug": "kubernetes-complete-course",
            "lesson_title": "Pod Lifecycle & Probes",
            "lesson_content": "Liveness probes detect deadlocked containers and restart the Pod.",
            "student_code": "livenessProbe:\n  httpGet:\n    path: /healthz",
            "mode": "explain_simple",
            "language_style": "simple_telugu_mix",
            "history": [
                {"role": "user", "text": "What is a Pod?"},
                {"role": "assistant", "text": "A Pod is the smallest deployable unit in Kubernetes."},
            ],
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["success"] is True
    assert body["mode"] == "explain_simple"
    assert "Pod Lifecycle & Probes" in body["answer"]


def test_ai_tutor_rate_limit(monkeypatch) -> None:
    monkeypatch.setattr(ai_main, "GEMINI_API_KEY", "")
    monkeypatch.setattr(ai_main, "TUTOR_RATE_LIMIT_PER_MIN", 2)
    ai_main._tutor_buckets.clear()

    payload = {"question": "What is a variable?"}
    assert client.post("/ai/tutor", json=payload).status_code == 200
    assert client.post("/ai/tutor", json=payload).status_code == 200
    limited = client.post("/ai/tutor", json=payload)
    assert limited.status_code == 429
    ai_main._tutor_buckets.clear()
