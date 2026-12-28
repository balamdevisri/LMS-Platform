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


# --- Round 2 (retest after PR #112): definitions were still missing or
# buried, course-overview marketing ranked as answers, comparison
# questions did not give one definition per side, and the packed index
# predated the PR #110 "Definition:" lines (index regenerated; see
# build_chunk_index.py).

def test_rag_definition_first_over_other_definitions():
    chunk = _chunk(
        "Core Concepts Retrieval Metrics Definition: Retrieval metrics, "
        "like recall@k, measure whether the correct chunks were found in "
        "the top results. Core Concepts The RAG Flow Definition: The RAG "
        "flow is: embed the question, retrieve relevant document chunks, "
        "add them to the prompt, and generate an answer with citations.",
        lesson="Why RAG? Grounding and Citations", course="Generative AI")
    sents = _best_sentences("What is RAG in simple words?", [chunk])
    assert sents and "RAG flow is" in sents[0][1]
    assert not sents[0][1].startswith("Core Concepts")


def test_comparison_one_definition_per_side_list_tuple():
    chunk = _chunk(
        "An iterable is any Python object capable of returning its members "
        "one at a time, such as list, tuple, dict and str. A list is a "
        "mutable ordered collection, so items can be added, removed or "
        "changed after creation. A tuple is an immutable ordered "
        "collection, so its items cannot be changed after creation.",
        lesson="Lists and Tuples", course="Python", slug="python")
    sents = _best_sentences(
        "Difference between list and tuple in Python", [chunk])
    joined = [s for _, s in sents]
    assert any("list is a mutable" in s for s in joined[:2])
    assert any("tuple is an immutable" in s for s in joined[:2])


def test_comparison_ml_vs_deep_learning_both_sides():
    overview = {"text": "You will build skills in Python & ML, Deep "
                        "Learning, MLOps and Model Serving. This "
                        "professional KaizenQ course teaches AI/ML "
                        "Engineering step by step in simple language.",
                "courseSlug": "ai-ml", "courseTitle": "AI/ML Engineering",
                "moduleTitle": "Course overview",
                "lessonTitle": "AI/ML Engineering", "lessonId": "ov"}
    lesson = _chunk(
        "Machine learning is a method where models learn patterns from "
        "data instead of following only hand-written rules. Deep learning "
        "is a part of machine learning that uses multi-layer neural "
        "networks to learn complex patterns from large datasets. A GPU "
        "speeds up the many parallel calculations in deep learning.",
        lesson="ML Foundations", course="Artificial Intelligence (AI/ML)",
        slug="ai")
    sents = _best_sentences("ML vs deep learning difference",
                            [overview, lesson])
    joined = [s for _, s in sents]
    assert any("Machine learning is" in s for s in joined[:2])
    assert any("Deep learning is" in s for s in joined[:2])
    assert not any("You will build skills" in s for s in joined)


def test_normalisation_dbms_not_scaling_sense():
    scaling = _chunk(
        "Normalisation is scaling values to a common range so they can "
        "be compared fairly across different features in a dataset.",
        lesson="Feature Scaling", course="Data Analytics", slug="da")
    dbms = _chunk(
        "Normalization is the process of organising tables and columns "
        "to reduce data redundancy and improve data integrity, using "
        "normal forms such as 1NF, 2NF and 3NF in database design. "
        "Denormalization: When and Why is a core DBMS concept every "
        "developer and data professional uses daily. Understand "
        "Normalisation and explain it in your own words.",
        lesson="1NF and 2NF with Examples",
        course="Database Management System (DBMS)", slug="dbms")
    idx = HybridIndex([dict(scaling), dict(dbms)])
    hits = idx.search("What is normalisation in DBMS?")
    assert hits and hits[0][1]["courseSlug"] == "dbms"
    ans = compose_answer("What is normalisation in DBMS?", hits)
    assert "reduce data redundancy" in ans["answer"]
    assert "uses daily" not in ans["answer"]
    assert "in your own words" not in ans["answer"].split("Check question")[0]


def test_round2_boilerplate_patterns_filtered():
    chunk = _chunk(
        "Understand HTML and CSS and explain it in your own words. "
        "Real-World Connection Opening a website sends GET requests for "
        "HTML, CSS, scripts and images from the server every time. "
        "HTML structures content; CSS controls layout and appearance "
        "for every page a student builds in this web course module.",
        lesson="HTML and CSS", course="Web Development", slug="web")
    sents = _best_sentences("Difference between HTML and CSS", [chunk])
    joined = " ".join(s for _, s in sents)
    assert "HTML structures content" in joined
    assert "in your own words" not in joined
    assert "Real-World Connection" not in joined


def test_trailing_period_not_a_topic_word():
    # "Explain simply." used to tokenise as "simply." and the relevance
    # guard rejected every chunk (test_local_rag qubit question).
    assert tokens("What is a qubit? Explain simply.") == ["qubit"]
    chunk = _chunk(
        "A qubit is the basic unit of quantum information, existing as a "
        "combination of 0 and 1 until it is measured by the system.",
        lesson="Qubits", course="Quantum Computing", slug="quantum")
    idx = HybridIndex([dict(chunk)])
    assert idx.search("What is a qubit? Explain simply.")


# --- Round 3 (retest after PR #113): course data itself lacked the
# definition sentences for ML/DL, list/tuple, normalisation and qubit.
# Definition lines were added to those lessons and the index regenerated
# (173 -> 187 definition lines). These tests use the exact added text.

def test_round3_ml_dl_added_definitions_both_sides():
    chunk = _chunk(
        "Definition: Deep learning is a part of machine learning that "
        "uses neural networks with many layers to learn patterns from "
        "large amounts of data, such as images, speech and text. "
        "Definition: Machine learning is a way for computers to learn "
        "patterns from data and use those patterns to make predictions "
        "or decisions, instead of following only fixed rules written "
        "by a programmer. A GPU is a processor that speeds up the many "
        "parallel calculations in deep learning.",
        lesson="Module 5 - Complete Notes",
        course="Artificial Intelligence (AI/ML)", slug="ai")
    sents = [s for _, s in _best_sentences(
        "ML vs deep learning difference", [chunk])]
    assert any("Machine learning is a way" in s for s in sents[:2])
    assert any("Deep learning is a part" in s for s in sents[:2])
    assert not any(s.startswith("A GPU") for s in sents[:2])


def test_round3_list_tuple_added_definitions_both_sides():
    chunk = _chunk(
        "Definition: A list in Python is an ordered collection that is "
        "mutable, which means its items can be changed, added or "
        "removed after the list is created. Definition: A tuple in "
        "Python is an ordered collection that is immutable, which "
        "means its items cannot be changed after the tuple is created.",
        lesson="Module 8 - Complete Notes",
        course="Python Through OOPs", slug="python")
    sents = [s for _, s in _best_sentences(
        "Difference between list and tuple in Python", [chunk])]
    assert any("list in Python is" in s and "mutable" in s
               for s in sents[:2])
    assert any("tuple in Python is" in s and "immutable" in s
               for s in sents[:2])


def test_round3_normalisation_added_definition_first():
    chunk = _chunk(
        "1NF and 2NF with Examples is a core DBMS concept every "
        "developer and data professional uses daily. Definition: "
        "Normalisation in DBMS is the process of organising tables "
        "and columns to reduce data redundancy, which means storing "
        "the same data again and again, and to avoid update, insert "
        "and delete anomalies. Definition: The normal forms 1NF, 2NF, "
        "3NF and BCNF are step-by-step rules that make a database "
        "design cleaner.",
        lesson="1NF and 2NF with Examples",
        course="Database Management System (DBMS)", slug="dbms")
    sents = [s for _, s in _best_sentences(
        "What is normalisation in DBMS?", [chunk])]
    assert sents and "Normalisation in DBMS is" in sents[0]
    assert "reduce data redundancy" in sents[0]
    assert "uses daily" not in " ".join(sents)


def test_round3_qubit_added_definition_first():
    chunk = _chunk(
        "Definition: A qubit is the basic unit of quantum "
        "information, like a bit in a normal computer, but a qubit "
        "can be 0, 1, or a superposition, which means a combination "
        "of 0 and 1, until it is measured. Superposition A qubit "
        "existing as a combination of 0 and 1 until measured.",
        lesson="Module 2 - Complete Notes",
        course="Quantum Computing", slug="quantum")
    sents = [s for _, s in _best_sentences("What is a qubit?", [chunk])]
    assert sents and "basic unit of quantum information" in sents[0]




GENAI_CHUNK = _chunk(
    "Foundation Models Definition: A foundation model is one large model "
    "trained on broad data that can be adapted to many tasks, like one "
    "engine powering chat, summary and coding help. Generative AI "
    "Definition: Generative AI is AI that creates new content, text, code, "
    "images, audio or video, instead of only choosing a label, like "
    "writing a fresh email reply for a customer in seconds. Discriminative "
    "AI Definition: Discriminative AI is AI that sorts input into fixed "
    "categories, like a spam filter deciding spam or not spam. "
    "Real-World Example A support team uses a generative model to draft "
    "replies from past tickets; a human approves before sending.",
    lesson="What Is Generative AI?", course="Generative AI",
    slug="generative-ai-agentic-ai")


def test_example_intent_leads_with_example_not_definitions():
    ans = compose_answer(
        'Give me a practical real-world example of "What Is Generative AI?".',
        [(1.0, GENAI_CHUNK)], mode="explain_simple",
        lesson_title="What Is Generative AI?")
    text = ans["answer"]
    assert text.startswith("Real-world example"), text
    first = [l for l in text.splitlines() if l.startswith("1.")][0]
    # Round 2: Definition: lines never lead an example answer, even the
    # Generative AI definition with "like writing a fresh email reply".
    assert "Example:" in first and "Definition:" not in first, first
    assert "Discriminative" not in first, first


def test_example_never_leads_with_opposite_definition_live_chunks():
    # Exact live chunks 2026-12-28 19:07 IST: point 1 was the
    # Discriminative AI definition ("like a spam filter"); the real
    # examples are the support-team and startup FAQ lines.
    core = _chunk(
        "Core Concepts Discriminative AI Definition: Discriminative AI "
        "is AI that sorts input into fixed categories, like a spam filter "
        "deciding 'spam' or 'not spam'. Generative AI Definition: "
        "Generative AI is AI that creates new content — text, code, "
        "images, audio or video — instead of only choosing a label, like "
        "writing a fresh email reply.",
        lesson="What Is Generative AI?", course="Generative AI",
        slug="generative-ai-agentic-ai")
    support = _chunk(
        "Real-World Example A support team uses a generative model to "
        "draft replies from past tickets; a human approves before "
        "sending. Drafting time drops from 6 minutes to 1 minute per "
        "ticket, while accountability stays with the human.",
        lesson="What Is Generative AI?", course="Generative AI",
        slug="generative-ai-agentic-ai")
    faq = _chunk(
        "Real-World Example A startup routes FAQ answers to a small model "
        "(fast, cheap) and escalates complex complaints to a large model. "
        "Same quality where it matters, 70% lower API bill.",
        lesson="The Generative AI Landscape and Choosing a Model",
        course="Generative AI", slug="generative-ai-agentic-ai")
    ans = compose_answer(
        'Give me a practical real-world example of "What Is Generative AI?".',
        [(3.0, core), (2.0, faq), (1.0, support)], mode="explain_simple",
        lesson_title="What Is Generative AI?")
    text = ans["answer"]
    first = [l for l in text.splitlines() if l.startswith("1.")][0]
    assert "Example:" in first, first
    assert "Definition:" not in first and "Discriminative" not in first, first
    assert "support team" in first or "startup routes FAQ" in first, first


def test_cross_course_question_falls_back_to_all_courses():
    cloud = _chunk(
        "Cloud concepts include regions, availability zones and virtual "
        "machines that run applications on remote servers for teams.",
        lesson="Module 1 Cloud Concepts & AWS", course="Cloud",
        slug="cloud-aws")
    idx = HybridIndex([dict(cloud), dict(GENAI_CHUNK)])
    hits = idx.search("Explain Gen AI", course_slug="cloud-aws")
    assert hits, "cross-course question returned no-match"
    assert hits[0][1]["courseSlug"] == "generative-ai-agentic-ai", hits


def test_summary_quiz_interview_intents_lead_right():
    summary = compose_answer(
        'Summarize the key concepts of "What Is Generative AI?" in bullet points.',
        [(1.0, GENAI_CHUNK)], lesson_title="What Is Generative AI?")
    assert summary["answer"].startswith("Summary"), summary["answer"]
    quiz = compose_answer('Quiz me with 3 practical questions on "What Is Generative AI?".',
                          [(1.0, GENAI_CHUNK)], mode="quiz")
    assert "Quiz time" in quiz["answer"] and "______" in quiz["answer"]
    interview = compose_answer(
        'What are the top interview questions asked on "What Is Generative AI?"?',
        [(1.0, GENAI_CHUNK)], mode="interview")
    assert "Q1: What is What Is Generative AI??" in interview["answer"] \
        or "Q1:" in interview["answer"]
    assert "A:" in interview["answer"]


def test_extra_knowledge_base_answers_thin_topics():
    """Extra KB (2026-12-28): topics lessons cover thinly now answer
    with definition + example, cited as KaizenQ Knowledge Base."""
    from kaizenq_llm.corpus import kb_chunks
    kb = kb_chunks(Path(__file__).resolve().parent / "data" / "extra_knowledge_base.json")
    assert len(kb) >= 120, len(kb)
    assert all(c["courseTitle"] == "KaizenQ Knowledge Base" for c in kb)
    idx = HybridIndex([dict(c) for c in kb])
    for q, needle in [("What is deadlock in operating system?", "Deadlock"),
                      ("What is a JWT?", "JSON Web Token"),
                      ("Explain binary search", "Binary search"),
                      ("What is the STAR method?", "STAR method")]:
        hits = idx.search(q)
        assert hits, q
        ans = compose_answer(q, hits)
        assert needle in ans["answer"], (q, ans["answer"])
        assert ans["sources"][0]["courseTitle"] == "KaizenQ Knowledge Base"
    # Example intent over KB leads with the KB example sentence.
    hits = idx.search("Give a real-world example of deadlock")
    ans = compose_answer("Give a real-world example of deadlock", hits)
    first = [ln for ln in ans["answer"].splitlines() if ln.startswith("1.")][0]
    assert "Example:" in first and "Definition:" not in first, first


def test_course_material_preferred_over_knowledge_base():
    """KB supplements, never overrides a matching lesson definition."""
    from kaizenq_llm.corpus import kb_chunks
    kb = [c for c in kb_chunks(Path(__file__).resolve().parent / "data"
                               / "extra_knowledge_base.json")
          if c["lessonTitle"] == "RAG"]
    idx = HybridIndex([dict(RAG_CHUNK)] + [dict(c) for c in kb])
    hits = idx.search("What is RAG in simple words?")
    assert hits and hits[0][1]["courseSlug"] != "kaizenq-knowledge-base", hits


def test_typo_genarative_ai_cross_course_from_legal_lesson():
    # Exact Manoj screenshot 2026-12-28 20:11 IST: Legal lesson context,
    # typed "Genarative AI" -> no-match. Must cross-course answer.
    legal = _chunk(
        "Legal System and Business Law Basics covers contracts, courts and "
        "business obligations for founders and managers in India today.",
        lesson="Module 1: Legal System and Business Law Basics",
        course="Business Law", slug="business-law")
    genai = _chunk(
        "Generative AI — Definition: Generative AI creates new content "
        "such as text, code, images, audio and video from patterns it "
        "learned in training data. A generative model writes the email "
        "itself instead of only sorting it into a fixed category.",
        lesson="What Is Generative AI?",
        course="Generative AI — From Fundamentals to Real-World Applications",
        slug="generative-ai-agentic-ai")
    idx = HybridIndex([legal, genai])
    hits = idx.search("Genarative AI", course_slug="business-law")
    assert hits, "typo topic-only query must not return no-match"
    assert hits[0][1]["courseSlug"] == "generative-ai-agentic-ai"
    ans = compose_answer("Genarative AI", hits)
    assert "creates new content" in ans["answer"]


def test_common_typos_and_fuzzy_correction():
    py = _chunk(
        "Python — Definition: Python is a readable programming language "
        "used for web backends, automation, data work and AI applications.",
        lesson="Python Basics", course="Python", slug="python")
    ml = _chunk(
        "Machine Learning — Definition: Machine learning is AI that "
        "learns patterns from data to make predictions or decisions.",
        lesson="ML Essentials", course="Artificial Intelligence", slug="ai")
    db = _chunk(
        "Database — Definition: A database is an organised store of data "
        "that applications can query, update and protect with access rules.",
        lesson="Database Basics", course="DBMS", slug="dbms")
    idx = HybridIndex([py, ml, db])
    assert idx.search("What is pyhton?")[0][1]["courseSlug"] == "python"
    assert idx.search("machne lerning")[0][1]["courseSlug"] == "ai"
    assert idx.search("What is a databse?")[0][1]["courseSlug"] == "dbms"
    # Fuzzy (not in typo map): "generativ" -> generative vocabulary.
    genai = _chunk(
        "Generative AI creates new content such as text and images from "
        "patterns learned in training data for many practical applications.",
        lesson="What Is Generative AI?", course="Generative AI", slug="genai")
    idx2 = HybridIndex([py, genai])
    assert idx2.search("generativ ai")[0][1]["courseSlug"] == "genai"






def test_vector_semantic_query_without_exact_keywords():
    # Meaning-based questions: lesson never uses the student's words
    # ("computer", "examples" / "store"), neighbour expansion must
    # still retrieve the right lesson through the local vector index.
    ml = _chunk(
        "Machine learning is a method where a model learns patterns "
        "from training data and improves predictions with more data. "
        "Training a model on labelled data teaches it to classify new "
        "inputs, and evaluation measures prediction accuracy.",
        lesson="Machine Learning Basics", course="Artificial Intelligence",
        slug="artificial-intelligence")
    db = _chunk(
        "A database management system organises data in tables made of "
        "rows and columns. SQL queries read and update records in "
        "relational tables, and keys connect one table to another.",
        lesson="Database Basics", course="Database Management System",
        slug="database-management-system")
    cook = _chunk(
        "Biryani is a rice dish layered with spices, saffron and "
        "vegetables, cooked slowly in a sealed pot for flavour.",
        lesson="Cooking", course="Food", slug="food")
    idx = HybridIndex([dict(ml), dict(db), dict(cook)])
    hits = idx.search("how does a computer learn from examples")
    assert hits and hits[0][1]["courseSlug"] == "artificial-intelligence", hits
    hits = idx.search("where do we store data in tables rows columns")
    assert hits and hits[0][1]["courseSlug"] == \
        "database-management-system", hits
    # Vector stats are reported for /health.
    stats = idx.vector_stats()
    assert stats["type"] == "local-vector-index"
    assert stats["vectors"] == 3 and stats["dimensions"] > 10


def test_bare_examples_word_is_not_example_intent():
    # Live retest 2026-12-28: "how does a computer learn from
    # examples" was treated as example intent (bare word "examples")
    # and answered with a computer-vision example, not Machine
    # Learning. Example intent needs an explicit request.
    from kaizenq_llm.rag import _intent
    assert _intent("how does a computer learn from examples") != "example"
    assert _intent('Give me a practical real-world example of '
                   '"What Is Generative AI?".') == "example"
    assert _intent("Give a real-world example of deadlock") == "example"
    assert _intent("Show an example of recursion") == "example"
    assert _intent("Explain RAG with an example") == "example"


def test_semantic_learn_from_examples_answers_machine_learning():
    # Exact live query with vision/robot distractors that share the
    # stray word "computer": answer must be Machine Learning,
    # definition-first, not an example-led vision answer.
    ml = _chunk(
        "Machine Learning — Definition: Machine learning is a method "
        "where a model learns patterns from training data and improves "
        "predictions with more data. Training a model on labelled data "
        "teaches it to classify new inputs.",
        lesson="Machine Learning", course="KaizenQ Knowledge Base",
        slug="kaizenq-knowledge-base")
    vision = _chunk(
        "Computer vision lets a computer see and understand images. "
        "For example, a robot camera recognises faces and objects in "
        "real time using image processing.",
        lesson="Computer Vision", course="Artificial Intelligence",
        slug="artificial-intelligence")
    robot = _chunk(
        "A robot is a machine that senses its environment and acts. "
        "For example, warehouse robots move boxes using computer "
        "control and sensors.",
        lesson="Robotics Basics", course="Artificial Intelligence",
        slug="artificial-intelligence")
    idx = HybridIndex([dict(vision), dict(robot), dict(ml)])
    q = "how does a computer learn from examples"
    hits = idx.search(q)
    assert hits and "Machine Learning" in hits[0][1]["lessonTitle"], hits
    ans = compose_answer(q, hits)
    text = ans["answer"]
    assert not text.startswith("Real-world example"), text
    assert "Machine learning is a method" in text.splitlines()[1], text


def test_vector_off_topic_stays_no_match():
    ml = _chunk(
        "Machine learning models learn patterns from training data and "
        "make predictions on new inputs after evaluation.",
        lesson="Machine Learning Basics", course="Artificial Intelligence",
        slug="artificial-intelligence")
    idx = HybridIndex([dict(ml)])
    assert idx.search("who won the cricket match yesterday") == []


if __name__ == "__main__":
    for name, fn in sorted(dict(globals()).items()):
        if name.startswith("test_"):
            fn()
            print("PASS", name)
    print("All answer-quality tests passed.")
