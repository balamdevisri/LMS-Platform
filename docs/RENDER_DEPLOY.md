# Render deploy runbook - ai-python backend (AI Tutor)

Live service: https://lms-platform-qhkw.onrender.com
Code: `ai-python/` in this repo, branch `main`.

## Symptom seen 2026-12-28

- PR #105/#106/#107 merged to `main` (HEAD `abe5dc1`), Vercel deployed.
- `GET /health` returned OK but WITHOUT the `local_rag` field that
  `ai-python/main.py` on main returns -> Render was still on old code.
- `POST /ai/tutor` with a simple question timed out after 90s, 0 bytes
  (students saw "Sorry, the AI Tutor is busy right now").
- GitHub commit status for main showed only Vercel - no Render status,
  and the repo had no `render.yaml`. So auto-deploy from this repo/branch
  was off, or the service is connected to a different repo/branch.

## One-time fix in the Render dashboard (service owner only)

1. Open the service behind `lms-platform-qhkw.onrender.com`.
2. **Manual Deploy -> Deploy latest commit.** Wait for "Live".
3. Settings -> confirm ALL of these, fix any that differ:
   - Repository: `bhanuprakashachari5092/KaizenQ-LMS-Platform`
   - Branch: `main`
   - Root Directory: `ai-python`
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - Health Check Path: `/health`
   - Auto-Deploy: **On Commit** (not Off, not After CI Checks Pass
     unless Render checks are actually wired)
4. Do NOT create a second service / new Blueprint blindly - that makes a
   duplicate URL and the frontend still points at the old one. The
   `render.yaml` in the repo root documents the correct settings; only
   sync it as a Blueprint after its `name` matches the existing service.

## Verify after deploy (must all pass before calling it done)

1. `GET https://lms-platform-qhkw.onrender.com/health` includes
   `"local_rag": {...}` with chunks > 0.
2. `POST /ai/tutor` `{"question":"What is a variable in Python?","mode":"tutor","language_style":"english","use_rag":true}`
   answers in seconds (own-data RAG first, no Gemini wait).
3. On kaizenq.in, ask the AI Assistant/Tutor the same question on phone.
