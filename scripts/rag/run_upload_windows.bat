@echo off
setlocal EnableExtensions
REM KaizenQ RAG re-upload for all 83 courses - Windows CMD, one command.
REM Usage:  scripts\rag\run_upload_windows.bat
REM Safe to re-run: chunks already in Firestore are skipped (resumable).
REM The Gemini key is typed locally only, never echoed, never saved to a file.

REM --- Go to repo root (this file is in scripts\rag) ---
cd /d "%~dp0..\.."
if not exist "scripts\rag\chunk_courses.py" (
  echo ERROR: Run this from inside the KaizenQ repo. chunk_courses.py not found.
  pause
  exit /b 1
)

REM --- Service account file (Downloads) ---
set "FIREBASE_SERVICE_ACCOUNT_PATH=%USERPROFILE%\Downloads\kaizenq-9f2a1-firebase-adminsdk-fbsvc-144850641a.json"
if not exist "%FIREBASE_SERVICE_ACCOUNT_PATH%" (
  echo ERROR: Service account file not found:
  echo   %FIREBASE_SERVICE_ACCOUNT_PATH%
  echo Put the kaizenq-9f2a1 firebase-adminsdk JSON file in Downloads, then re-run.
  pause
  exit /b 1
)

REM --- Gemini key: use existing env var, else prompt (input not echoed back by us) ---
if "%GEMINI_API_KEY%"=="" (
  set /p "GEMINI_API_KEY=Paste GEMINI_API_KEY and press Enter: "
)
if "%GEMINI_API_KEY%"=="" (
  echo ERROR: No GEMINI_API_KEY given. Nothing uploaded.
  pause
  exit /b 1
)

REM --- Log file with timestamp ---
if not exist "scripts\rag\logs" mkdir "scripts\rag\logs"
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "STAMP=%%i"
set "LOG=scripts\rag\logs\upload-%STAMP%.log"
echo Logging to %LOG%

REM --- Install deps (quiet; only first run takes time) ---
echo Installing/checking Python packages...
python -m pip install -q -r scripts\rag\requirements.txt >> "%LOG%" 2>&1
if errorlevel 1 (
  echo ERROR: pip install failed. See %LOG%
  pause
  exit /b 1
)

REM --- Step 1: chunk all 83 courses ---
echo [1/3] Chunking courses...
python scripts\rag\chunk_courses.py 2>&1 | powershell -NoProfile -Command "$input | Tee-Object -FilePath '%LOG%' -Append"
if errorlevel 1 (
  echo ERROR: Chunking failed. See %LOG%
  pause
  exit /b 1
)

REM --- Step 2: dry-run check ---
echo [2/3] Dry-run check...
python scripts\rag\embed_upload_firestore.py >> "%LOG%" 2>&1
if errorlevel 1 (
  echo ERROR: Dry-run failed. See %LOG%
  pause
  exit /b 1
)

REM --- Step 3: real upload, resumable, capped retries on quota (429) ---
echo [3/3] Uploading new chunks to Firestore (already-uploaded chunks are skipped)...
set /a ATTEMPT=0
:upload
set /a ATTEMPT+=1
echo Upload attempt %ATTEMPT% of 3... >> "%LOG%"
python scripts\rag\embed_upload_firestore.py --apply 2>&1 | powershell -NoProfile -Command "$input | Tee-Object -FilePath '%LOG%' -Append"
if not errorlevel 1 goto done
if %ATTEMPT% GEQ 3 goto quota
if %ATTEMPT%==1 (set WAIT=60) else (set WAIT=300)
echo Upload stopped (likely Gemini quota 429). Already-uploaded chunks are safe.
echo Waiting %WAIT% seconds, then resuming automatically. Press Ctrl+C to stop and re-run later.
timeout /t %WAIT% /nobreak >nul
goto upload

:quota
echo.
echo STOPPED after 3 attempts - likely daily Gemini quota finished.
echo Nothing is lost: uploaded chunks stay in Firestore.
echo Tomorrow just run this same file again - it resumes and skips done chunks.
echo Log: %LOG%
pause
exit /b 2

:done
echo.
echo DONE. All chunks uploaded (or already present).
echo Next: test the AI tutor signed in, ask a question from a NEW course, check citations.
echo Log: %LOG%
pause
endlocal
exit /b 0
