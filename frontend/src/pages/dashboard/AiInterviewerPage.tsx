import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Play, Repeat, Square, Upload, Volume2, VolumeX } from 'lucide-react';
import {
  ROLES, buildInterview, extractResumeProfile, scoreAnswer, summarise,
  type AnswerScore, type InterviewLevel, type InterviewQuestion, type InterviewRole,
} from '@/services/aiInterviewer';

// ── Browser voice helpers (free, no API key, no audio leaves the device) ────
function speak(text: string) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'en-IN';
  utter.rate = 0.92; // clear, slightly slow pace
  const voices = window.speechSynthesis.getVoices();
  const indian = voices.find((v) => v.lang?.toLowerCase().startsWith('en-in'))
    || voices.find((v) => /india/i.test(v.name));
  if (indian) utter.voice = indian;
  window.speechSynthesis.speak(utter);
}
function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void;
};
function getRecognition(): Recognition | null {
  const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

// ── Simple client-side PDF text extraction (FlateDecode streams) ────────────
async function extractPdfText(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const raw = new TextDecoder('latin1').decode(buf);
  const chunks: string[] = [];
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m: RegExpExecArray | null;
  while ((m = streamRe.exec(raw)) !== null) {
    let content = m[1];
    try {
      const bytes = Uint8Array.from(content, (c) => c.charCodeAt(0) & 0xff);
      const ds = new (window as any).DecompressionStream('deflate');
      const decompressed = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
      content = new TextDecoder('latin1').decode(decompressed);
    } catch { /* uncompressed stream: use as-is */ }
    const textRe = /\((?:\\.|[^()\\])*)\)\s*(?:Tj|'|")|\[(?:[^\]]*)\]\s*TJ/g;
    let t: RegExpExecArray | null;
    while ((t = textRe.exec(content)) !== null) {
      const parts = t[0].match(/\((?:\\.|[^()\\])*\)/g) || [];
      for (const p of parts) {
        chunks.push(p.slice(1, -1).replace(/\\([()\\])/g, '$1').replace(/\\n/g, ' '));
      }
      chunks.push('\n');
    }
  }
  return chunks.join(' ').replace(/[ \t]+/g, ' ').trim();
}

type Stage = 'setup' | 'interview' | 'result';

export const AiInterviewerPage: React.FC = () => {
  const [stage, setStage] = useState<Stage>('setup');
  const [resumeText, setResumeText] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileError, setFileError] = useState('');
  const [role, setRole] = useState<InterviewRole>('ai-engineer');
  const [level, setLevel] = useState<InterviewLevel>('beginner');
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [scores, setScores] = useState<AnswerScore[]>([]);
  const [showExplain, setShowExplain] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const recognitionRef = useRef<Recognition | null>(null);
  const answerBaseRef = useRef('');

  const profile = useMemo(() => extractResumeProfile(resumeText), [resumeText]);
  const current = questions[index];
  const summary = useMemo(
    () => (stage === 'result' ? summarise(questions, scores) : null),
    [stage, questions, scores],
  );
  const sttSupported = typeof window !== 'undefined'
    && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const askCurrent = useCallback((qs: InterviewQuestion[], i: number, voice: boolean) => {
    if (voice && qs[i]) speak(`Question ${i + 1}. ${qs[i].question}`);
  }, []);

  useEffect(() => () => { stopSpeaking(); recognitionRef.current?.stop(); }, []);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setFileError('');
    try {
      const text = file.name.toLowerCase().endsWith('.pdf')
        ? await extractPdfText(file)
        : await file.text();
      if (text.trim().length < 40) {
        setFileError('Could not read text from this file. Please paste your resume text below.');
      } else {
        setResumeText(text);
      }
    } catch {
      setFileError('Could not read this file. Please paste your resume text below.');
    }
  };

  const start = () => {
    const qs = buildInterview(role, level, profile);
    setQuestions(qs);
    setScores([]);
    setIndex(0);
    setAnswer('');
    setShowExplain(false);
    setStage('interview');
    askCurrent(qs, 0, voiceOn);
  };

  const submitAnswer = () => {
    if (!current) return;
    stopSpeaking();
    recognitionRef.current?.stop();
    setListening(false);
    const result = scoreAnswer(current, answer);
    const nextScores = [...scores, result];
    setScores(nextScores);
    if (voiceOn) speak(`Score ${result.score} out of 10. ${result.feedback}`);
    if (index + 1 >= questions.length) {
      setStage('result');
    } else {
      const next = index + 1;
      setIndex(next);
      setAnswer('');
      setShowExplain(false);
      // Small pause so feedback voice and next question do not overlap badly.
      window.setTimeout(() => askCurrent(questions, next, voiceOn), voiceOn ? 3500 : 0);
    }
  };

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = getRecognition();
    if (!rec) {
      setVoiceNote('Voice typing is not supported in this browser. Please type your answer. Chrome on phone works best.');
      return;
    }
    stopSpeaking();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    rec.continuous = true;
    answerBaseRef.current = answer ? `${answer.trim()} ` : '';
    rec.onresult = (e: any) => {
      let transcript = '';
      for (let i = 0; i < e.results.length; i++) transcript += e.results[i][0].transcript;
      setAnswer(answerBaseRef.current + transcript);
    };
    rec.onerror = (e: any) => {
      setListening(false);
      setVoiceNote(e?.error === 'not-allowed'
        ? 'Microphone permission was blocked. Allow mic in browser settings, or type your answer.'
        : 'Voice typing stopped. You can type or tap the mic again.');
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
      setVoiceNote('Listening… speak now. You can edit the text before submitting.');
    } catch {
      setVoiceNote('Could not start the microphone. Please type your answer.');
    }
  };

  const card = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm';
  const btn = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:opacity-50';

  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-6 sm:py-8">
      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-100">AI Interviewer</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
        Upload your resume, choose a role. AI asks clear questions from your resume and role.
        Answer by voice or typing. Your resume and voice stay in your browser — nothing is uploaded.
      </p>

      {stage === 'setup' && (
        <div className={`${card} mt-5 space-y-5`}>
          <div>
            <label className="text-sm font-bold text-slate-800 dark:text-zinc-200">1. Your resume (PDF or text file)</label>
            <label className={`${btn} mt-2 w-full cursor-pointer border border-dashed border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300`}>
              <Upload size={16} /> {fileName || 'Upload resume'}
              <input
                type="file" accept=".pdf,.txt,.md" className="hidden"
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
            </label>
            {fileError && <p className="mt-2 text-sm text-amber-600 dark:text-amber-400">{fileError}</p>}
            <textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={6}
              placeholder="…or paste your resume text here (skills and projects)"
              className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            {resumeText.trim().length >= 40 && (
              <p className="mt-2 text-sm text-slate-600 dark:text-zinc-300">
                Found skills: <b>{profile.skills.join(', ') || 'none yet'}</b>
                {profile.projects.length > 0 && <> · Projects: <b>{profile.projects.join(', ')}</b></>}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-bold text-slate-800 dark:text-zinc-200">2. Target role</label>
              <select
                value={role} onChange={(e) => setRole(e.target.value as InterviewRole)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-bold text-slate-800 dark:text-zinc-200">3. Your level</label>
              <select
                value={level} onChange={(e) => setLevel(e.target.value as InterviewLevel)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="beginner">Beginner (6 questions)</option>
                <option value="intermediate">Intermediate (8 questions)</option>
                <option value="advanced">Advanced (10 questions)</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-zinc-300">
            <input type="checkbox" checked={voiceOn} onChange={(e) => setVoiceOn(e.target.checked)} />
            Voice ON — AI speaks questions, I answer by voice or typing
          </label>
          {!sttSupported && (
            <p className="text-sm text-amber-600 dark:text-amber-400">
              Voice typing is not supported in this browser. Typing works. For voice, use Chrome.
            </p>
          )}
          <button onClick={start} className={`${btn} w-full bg-indigo-600 text-white hover:bg-indigo-500`}>
            <Play size={16} /> Start Interview
          </button>
        </div>
      )}

      {stage === 'interview' && current && (
        <div className={`${card} mt-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
              Question {index + 1} / {questions.length} · {current.topic}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => speak(current.question)}
                className={`${btn} border border-slate-200 dark:border-slate-700`}
                aria-label="Repeat question"
              >
                <Repeat size={15} /> Repeat Question
              </button>
              <button
                onClick={() => { if (voiceOn) stopSpeaking(); setVoiceOn(!voiceOn); }}
                className={`${btn} border border-slate-200 dark:border-slate-700`}
                aria-label={voiceOn ? 'Mute voice' : 'Unmute voice'}
              >
                {voiceOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
                {voiceOn ? 'Mute' : 'Voice'}
              </button>
            </div>
          </div>

          <p className="text-lg font-bold leading-snug text-slate-900 dark:text-zinc-100">{current.question}</p>

          {!showExplain ? (
            <button onClick={() => setShowExplain(true)} className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
              Explain question
            </button>
          ) : (
            <div className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
              <p>{current.explain}</p>
              <p className="mt-1"><b>Hint:</b> {current.hint}</p>
            </div>
          )}

          {scores.length > 0 && (
            <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
              <b>Last answer: {scores[scores.length - 1].score}/10.</b> {scores[scores.length - 1].feedback}
              {scores[scores.length - 1].matched.length > 0 && (
                <p className="mt-1 text-emerald-700 dark:text-emerald-400">
                  Correct points: {scores[scores.length - 1].matched.join(', ')}
                </p>
              )}
              {scores[scores.length - 1].missing.length > 0 && (
                <p className="mt-1 text-amber-700 dark:text-amber-400">
                  Missing points: {scores[scores.length - 1].missing.join(', ')}
                </p>
              )}
            </div>
          )}

          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={5}
            placeholder="Type your answer here, or tap the mic and speak…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-base dark:border-slate-700 dark:bg-slate-800"
          />
          {voiceNote && <p className="text-sm text-slate-500 dark:text-zinc-400">{voiceNote}</p>}

          <div className="flex flex-wrap gap-2">
            <button
              onClick={toggleListening}
              className={`${btn} ${listening ? 'bg-red-600 text-white' : 'border border-slate-200 dark:border-slate-700'}`}
            >
              {listening ? <Square size={15} /> : <Mic size={15} />}
              {listening ? 'Stop Listening' : 'Answer by Voice'}
            </button>
            <button
              onClick={submitAnswer}
              disabled={answer.trim().length < 3}
              className={`${btn} flex-1 bg-indigo-600 text-white hover:bg-indigo-500`}
            >
              {index + 1 >= questions.length ? 'Submit & See Result' : 'Submit Answer'}
            </button>
          </div>
          {!sttSupported && (
            <p className="flex items-center gap-1 text-sm text-amber-600 dark:text-amber-400">
              <MicOff size={14} /> Voice typing not supported here — typing works. Use Chrome for voice.
            </p>
          )}
        </div>
      )}

      {stage === 'result' && summary && (
        <div className={`${card} mt-5 space-y-4`}>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-zinc-100">
            Your Score: {summary.total}/{summary.max} ({summary.percent}%)
          </h2>
          <p className="text-sm text-slate-600 dark:text-zinc-300">
            {summary.percent >= 75
              ? 'Strong interview. Keep practising to stay sharp.'
              : summary.percent >= 50
                ? 'Good base. Practise the weak topics below and try again.'
                : 'Start with the weak topics below, one by one. Then try again.'}
          </p>
          <div className="space-y-2">
            {summary.breakdown.map((b, i) => (
              <div key={i} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{b.topic}</span>
                <span className="flex items-center gap-2">
                  <span className="hidden h-2 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700 sm:block">
                    <span
                      className={`block h-full ${b.score >= 6 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                      style={{ width: `${b.score * 10}%` }}
                    />
                  </span>
                  <b>{b.score}/10</b>
                </span>
              </div>
            ))}
          </div>
          {summary.weakTopics.length > 0 && (
            <p className="text-sm text-amber-700 dark:text-amber-400">
              <b>Next practice:</b> {summary.weakTopics.join(', ')} — revise these in KaizenQ courses, then retry.
            </p>
          )}
          <button
            onClick={() => { stopSpeaking(); setStage('setup'); }}
            className={`${btn} w-full bg-indigo-600 text-white hover:bg-indigo-500`}
          >
            <Repeat size={15} /> Practice Again
          </button>
        </div>
      )}
    </div>
  );
};

export default AiInterviewerPage;
