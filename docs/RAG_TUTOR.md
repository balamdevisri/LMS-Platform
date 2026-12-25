# KaizenQ AI Tutor — RAG (Firestore) Phase 1+2

Goal: AI Tutor answers from KaizenQ course lessons (grounded, with citations),
trainer-style, instead of generic LLM answers. Storage: Firestore `ragChunks`
with vector search. Backend: `ai-python/` FastAPI on Render
(`lms-platform-qhkw.onrender.com`), endpoint `POST /ai/tutor`.

## Architecture
```
16 courses JSON -> scripts/rag/chunk_courses.py -> chunks.json (1,947 chunks)
  -> scripts/rag/embed_upload_firestore.py (Gemini embeddings)
  -> Firestore ragChunks {text, courseSlug, moduleTitle, lessonTitle, embedding: Vector(768)}
Student question -> /ai/tutor -> embed question -> findNearest (cosine, top 5,
  same course first) -> Gemini answer + [1][2] citations -> drawer shows Sources
Fallback: any RAG failure -> existing non-RAG Gemini tutor (nothing breaks).
```

## One-time setup (user steps, in order)
1. **Publish Firestore rules** — repo `firestore.rules` now has `ragChunks`
   (admin-only; clients denied, backend Admin SDK bypasses rules).
   Firebase Console -> Firestore -> Rules -> paste merged file -> Publish.
2. **Service account** — Firebase Console -> Project settings -> Service
   accounts -> Generate new private key. Keep the JSON secret; never commit.
3. **Chunk** (local): `python3 scripts/rag/chunk_courses.py`
   -> 16 courses, 367 lessons, 1,947 chunks (as of 2026-12-23).
4. **Embed + upload** (local, resumable):
   ```bash
   pip install -r scripts/rag/requirements.txt
   export GEMINI_API_KEY=...            # from Google AI Studio
   export FIREBASE_SERVICE_ACCOUNT_PATH=/path/to/service-account.json
   python3 scripts/rag/embed_upload_firestore.py          # dry-run first
   python3 scripts/rag/embed_upload_firestore.py --apply --limit 20   # test
   python3 scripts/rag/embed_upload_firestore.py --apply  # full (skips done)
   ```
5. **Vector index** (required before findNearest works; takes minutes):
   ```bash
   gcloud firestore indexes composite create \
     --project=kaizenq-9f2a1 \
     --collection-group=ragChunks \
     --query-scope=COLLECTION \
     --field-config=field-path=courseSlug,order=ascending \
     --field-config=field-path=embedding,vector-config='{"dimension":"768","flat":{}}'
   ```
   Also the plain (no-course-filter) vector index:
   ```bash
   gcloud firestore indexes composite create \
     --project=kaizenq-9f2a1 \
     --collection-group=ragChunks \
     --query-scope=COLLECTION \
     --field-config=field-path=embedding,vector-config='{"dimension":"768","flat":{}}'
   ```
   (`firestore.indexes.json` in repo carries the same config for
   `firebase deploy --only firestore:indexes`.)
6. **Render env vars** (ai-python service): `GEMINI_API_KEY` (already set),
   `FIREBASE_SERVICE_ACCOUNT_JSON` = full service-account JSON as one env var
   (or secret file + `FIREBASE_SERVICE_ACCOUNT_PATH`), optional
   `EMBEDDING_MODEL=gemini-embedding-001`, `EMBEDDING_DIM=768`,
   `RAG_TOP_K=5`, `RAG_MAX_DISTANCE=0.45`. Redeploy Render.
7. **Verify**: `GET /health` -> `"rag_configured": true`; ask tutor a lesson
   question -> answer with [1] citations + Sources list in drawer.

## Env vars reference
| Var | Where | Default |
|---|---|---|
| GEMINI_API_KEY | local upload + Render | — (required) |
| FIREBASE_SERVICE_ACCOUNT_PATH | local upload / Render secret file | — |
| FIREBASE_SERVICE_ACCOUNT_JSON | Render alternative | — |
| EMBEDDING_MODEL | both | gemini-embedding-001 |
| EMBEDDING_DIM | both (must match index) | 768 |
| GEMINI_MODEL | Render | gemini-3.8-flash |
| RAG_TOP_K / RAG_MAX_DISTANCE | Render | 5 / 0.45 (strict; keyword relevance guard also applied) |

## Costs (approx)
- Embeddings one-time: 1,947 chunks ~ 1.6M chars (~400k tokens) — well under
  $1 on Gemini embedding pricing; re-runs skip unchanged chunks.
- Per question: 1 query embedding + 1 Gemini answer (same as today + tiny
  embedding cost) + Firestore vector query reads (top 5 docs).
- Firestore storage: 1,947 docs x (text ~800 chars + 768 floats) ≈ 10 MB.

## Re-indexing after course edits
Re-run chunk + upload `--apply`; changed chunks re-embed, unchanged skip.
Deleted lessons: stale chunks remain until manually cleaned (Phase 6 task).

## Phase 3-6 (done)
- **Phase 3 Trainer brain** ✅ step-by-step, check question, gentle correction,
  Telugu-mix, citations, honest no-context handling.
- **Phase 4 Student memory** ✅ XP/level/streak/weak topics + `tutorSessions`.
- **Phase 5 Voice/UI polish** ✅ citation tap opens the lesson (same course
  in-place; other course via `/courses/:slug?mode=learn&lesson=:id`),
  follow-up suggestion chips, typing reveal, voice speed (0.85/0.96/1.15x),
  Stop/interrupt, cached-answer badge.
- **Phase 6 Safety/cost** ✅ `ai-python/tutor_guard.py`:
  - Firebase ID-token verification on /ai/tutor. Frontend already sends the
    token when signed in. **Enforcement is OFF by default** so signed-out
    students keep working; set Render env `TUTOR_REQUIRE_AUTH=true` to
    require sign-in (needs `FIREBASE_SERVICE_ACCOUNT_JSON` on Render).
  - Daily quota: `TUTOR_DAILY_LIMIT_USER` (default 100/user),
    `TUTOR_DAILY_LIMIT_ANON` (default 20/IP). Firestore `tutorUsage`
    (in-memory fallback), 429 with friendly message past the limit.
  - Answer cache: context-free common questions cached in Firestore
    `tutorCache` (+ in-memory), `TUTOR_CACHE_TTL_DAYS` default 14.
    Personalized/history/code questions are never cached.
  - Admin usage view: `/admin/tutor-usage` (questions/RAG/cache hits today,
    most reused cached answers).
  - Stale cleanup: `python scripts/rag/cleanup_stale_chunks.py`
    (dry-run default, `--apply` deletes stale ragChunks + expired cache).
  - Rules: `tutorCache`/`tutorUsage` admin-read, backend writes via Admin SDK.
    **Publish updated firestore.rules after pulling.**

## Phase 3+4 (2026-12-23)
- Trainer brain: step-by-step, one check question, gentle correction, voice-friendly,
  Telugu-mix, citations, honest partial-index behaviour (upload was 1000/1947,
  rate-limited; resume upload next day — tutor falls back gracefully meanwhile).
- Student memory: frontend sends own XP/level/streak, weak topics + recent quiz
  summary (local + own quizAttempts), current lesson; backend personalizes.
- Sessions: `tutorSessions/{uid}` own-uid only (publish updated firestore.rules);
  recent turns loaded as context on next tutor use.


## Wrong-topic answer fix (2026-12-23)
First 1,000 uploaded chunks covered only aws/c/DSA/DBMS/docker/git/java(partial) — React chunks start at position 1,526, so React questions retrieved loose AWS/Linux hits (distance cutoff 0.65) and the wrong answer was cached. Fixes: cutoff 0.45 + keyword relevance guard + relative-distance filter, cache version v2 (old entries ignored), only grounded RAG answers with sources are cached, no-context fallback teaches labelled general basics on-topic, upload script interleaves courses and supports `--course react-js-complete-course` to prioritise a course.

## New courses re-index note (2026-12-24)
67 poster courses added (83 total). Before tutor can cite them, re-run:
`python scripts/rag/chunk_courses.py` then `python scripts/rag/embed_upload_firestore.py --apply`
with GEMINI_API_KEY + FIREBASE_SERVICE_ACCOUNT_PATH set. Existing chunks are skipped.
