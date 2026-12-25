# RAG re-upload — 83 courses (67 new) — simple steps

The tutor currently cites only the first 16 courses (1,947 chunks in
Firestore `ragChunks`). The 67 new courses (83 total) need chunking +
embedding + upload. Existing chunks are skipped automatically, so this is
safe to re-run any number of times.

## One command (Windows CMD)

1. `git pull` in your KaizenQ repo folder.
2. Keep the service-account file in Downloads with this exact name:
   `kaizenq-9f2a1-firebase-adminsdk-fbsvc-144850641a.json`
   (never commit it, never paste it in chat).
3. Run:

   ```
   scripts\rag\run_upload_windows.bat
   ```

4. When asked, paste your `GEMINI_API_KEY` and press Enter
   (typed locally only; not saved, not echoed).
5. Wait. It does, in order: pip install → chunk all courses (prints
   Courses / Lessons / Chunks counts) → dry-run → real upload.
   Progress is logged to `scripts\rag\logs\upload-<date-time>.log`.

## If it stops (quota)

- The runner retries up to 3 times (waits 60s, then 300s) — a Gemini
  429/quota stop resumes by itself and skips already-uploaded chunks.
- If it still stops: quota for the day is likely finished. Nothing is
  lost. Next day run the same `.bat` again; it resumes where it stopped.
- Send Muse the last ~20 lines of the log file (no keys in it) if unsure.

## How to know it finished

- The window prints `DONE. All chunks uploaded (or already present).`
- The log's final upload lines show `uploaded X/X` then `Done.`
  A log ending mid-upload or mid-wait is only partial progress.
- Then test signed in on kaizenq.in: ask the AI tutor a question from a
  NEW course and check the answer shows citations/Sources from that course.

## Manual equivalent (if you prefer typing it)

```bat
cd <repo folder>
set FIREBASE_SERVICE_ACCOUNT_PATH=%USERPROFILE%\Downloads\kaizenq-9f2a1-firebase-adminsdk-fbsvc-144850641a.json
set GEMINI_API_KEY=<paste key here, in your CMD only>
python -m pip install -r scripts\rag\requirements.txt
python scripts\rag\chunk_courses.py
python scripts\rag\embed_upload_firestore.py
python scripts\rag\embed_upload_firestore.py --apply
```

Notes: embedding model `gemini-embedding-001`, dim 768 (must match the
existing vector indexes — do not change). Upload interleaves courses, so
even a partial upload covers all 83 courses thinly. `--limit 20` and
`--course <slug>` exist for test batches. See `docs/RAG_TUTOR.md` for the
full architecture, indexes, and Render env vars.
