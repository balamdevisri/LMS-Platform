import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown, ArrowUp, BookOpen, Check, ChevronDown, Copy, History, Maximize2, Mic, Minimize2,
  RotateCcw, Square, SquarePen, Trash2, Volume2, X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  askAiTutor, clearTutorSession, collectStudentContext, loadTutorSession, saveTutorSession, warmUpAiTutor,
  type TutorSource,
} from '@/services/aiTutorService';
import type { TutorMode, TutorPageContext } from '@/services/tutorSuggestions';
import {
  chatTitle, loadChats, newId, saveChats, upsertChat, type TutorConversation, type TutorMessage,
} from '@/services/tutorChatStore';
import { TutorMarkdown } from './TutorMarkdown';
import { copyText } from './copyText';
import { useSpeech } from './useSpeech';

/** A question sent in from outside the chat, e.g. a suggestion on the launcher. */
export interface TutorRequest {
  id: string;
  prompt: string;
  mode?: TutorMode;
}

export interface TutorChatProps {
  isOpen: boolean;
  onClose: () => void;
  context: TutorPageContext;
  courseTitle?: string;
  courseSlug?: string;
  lessonTitle?: string;
  lessonContent?: string;
  onOpenLesson?: (lessonId: string) => boolean;
  request?: TutorRequest | null;
  /** Sit beside the page on wide screens instead of floating over it. */
  docked?: boolean;
}

const MODES: { id: TutorMode; label: string; hint: string }[] = [
  { id: 'tutor', label: 'Explain', hint: 'Clear answers with examples' },
  { id: 'explain_simple', label: 'Keep it simple', hint: 'Beginner words and comparisons' },
  { id: 'debug', label: 'Debug code', hint: 'Find and fix the mistake' },
  { id: 'quiz', label: 'Quiz me', hint: 'Questions to test yourself' },
  { id: 'interview', label: 'Interview', hint: 'Questions with model answers' },
];

const ERRORS: Record<string, string> = {
  'daily-quota': 'You have reached the tutor limit for today. It opens again tomorrow.',
  'sign-in-required': 'Sign in to ask the tutor.',
  'rate-limit': 'Too many questions in one minute. Wait a moment, then try again.',
  'ai-busy': 'The tutor is still starting. Wait a few seconds, then try again.',
};
const NO_RETRY = new Set(['daily-quota', 'sign-in-required']);

const prefKey = 'kq_tutor_prefs';
const loadPrefs = (): { telugu: boolean; steps: boolean; voice: boolean } => {
  try {
    return { telugu: false, steps: false, voice: false, ...JSON.parse(localStorage.getItem(prefKey) || '{}') };
  } catch {
    return { telugu: false, steps: false, voice: false };
  }
};

const iconButton =
  'inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 disabled:cursor-default disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100';

export const TutorChat: React.FC<TutorChatProps> = ({
  isOpen, onClose, context, courseTitle, courseSlug, lessonTitle, lessonContent, onOpenLesson, request, docked = false,
}) => {
  const { user, userProfile } = useAuth();
  const uid = user?.uid || null;
  const navigate = useNavigate();
  const firstName = (userProfile?.name && userProfile.name !== 'Student User' ? userProfile.name : user?.displayName || '').split(' ')[0];

  const [chats, setChats] = useState<TutorConversation[]>(() => loadChats(uid));
  const [chatId, setChatId] = useState<string>(newId);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<TutorMode>('tutor');
  const [prefs, setPrefs] = useState(loadPrefs);
  const [busy, setBusy] = useState(false);
  const [waking, setWaking] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [reveal, setReveal] = useState<{ id: string; chars: number } | null>(null);
  const [atBottom, setAtBottom] = useState(true);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const chatIdRef = useRef(chatId);
  chatIdRef.current = chatId;
  const handledRequest = useRef<string | null>(null);

  const speech = useSpeech((text, final) => {
    if (final) void send(text);
    else setInput(text);
  });

  // ── Saved chats ──────────────────────────────────────────────────────────
  useEffect(() => {
    abortRef.current?.abort();
    const local = loadChats(uid);
    setChats(local);
    setMessages([]);
    setChatId(newId());
    if (local.length || !uid) return;
    // New device: bring back the last conversation saved with the account.
    let live = true;
    void loadTutorSession().then((turns) => {
      if (!live || !turns.length) return;
      const restored: TutorConversation = {
        id: newId(), title: 'Earlier chat', about: '', updatedAt: Date.now(),
        messages: turns.map((t) => ({ id: newId(), role: t.role, text: t.text })),
      };
      setChats((prev) => (prev.length ? prev : [restored]));
    });
    return () => { live = false; };
  }, [uid]);

  const persist = useCallback((id: string, list: TutorMessage[]) => {
    const firstQuestion = list.find((m) => m.role === 'user')?.text;
    if (!firstQuestion) return;
    setChats((prev) => {
      const old = prev.find((c) => c.id === id);
      const next = upsertChat(prev, {
        id, title: old?.title || chatTitle(firstQuestion), about: old?.about || context.label, updatedAt: Date.now(), messages: list,
      });
      saveChats(uid, next);
      return next;
    });
  }, [uid, context.label]);

  useEffect(() => {
    try { localStorage.setItem(prefKey, JSON.stringify(prefs)); } catch { /* not saved this time */ }
  }, [prefs]);

  // ── Ask ──────────────────────────────────────────────────────────────────
  const send = async (raw: string, askMode: TutorMode = mode, base: TutorMessage[] = messagesRef.current) => {
    const question = raw.trim();
    if (question.length < 2 || abortRef.current) return;
    const controller = new AbortController();
    abortRef.current = controller;
    const id = chatIdRef.current;
    speech.stopSpeaking();

    const history = base.filter((m) => !m.error).slice(-8).map((m) => ({ role: m.role, text: m.text.slice(0, 1500) }));
    const asked: TutorMessage[] = [...base, { id: newId(), role: 'user', text: question, mode: askMode }];
    setMessages(asked);
    persist(id, asked);
    setInput('');
    setBusy(true);
    setReveal(null);
    setAtBottom(true);

    let reply: TutorMessage | null = null;
    try {
      const student = await collectStudentContext(lessonTitle);
      const res = await askAiTutor(
        {
          question: question.slice(0, 2000),
          course_slug: courseSlug,
          lesson_title: lessonTitle,
          lesson_content: (lessonContent || '').slice(0, 6000),
          mode: askMode,
          language_style: prefs.telugu ? 'simple_telugu_mix' : 'english',
          history,
          student_context: student,
          use_rag: true,
          trainer: prefs.steps,
        },
        () => { if (abortRef.current === controller) setWaking(true); },
        controller.signal,
      );
      reply = { id: newId(), role: 'assistant', text: res.answer, sources: res.sources, followups: res.followups, mode: askMode };
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code !== 'stopped') {
        reply = {
          id: newId(), role: 'assistant', error: true, failed: !NO_RETRY.has(code), mode: askMode,
          text: ERRORS[code] || 'The tutor could not be reached. Check your connection, then try again.',
        };
      }
    }
    // A newer chat may be open by now; the stopped request must not touch it.
    if (abortRef.current !== controller) return;
    abortRef.current = null;
    setBusy(false);
    setWaking(false);
    if (!reply) return;
    const done = [...asked, reply];
    setMessages(done);
    persist(id, done);
    if (reply.error) return;
    setReveal({ id: reply.id, chars: 0 });
    void saveTutorSession(done.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text })), lessonTitle);
    if (prefs.voice) speech.speak(reply.id, reply.text);
  };

  const stop = () => {
    if (reveal) { setReveal(null); return; }
    const c = abortRef.current;
    abortRef.current = null;
    c?.abort();
    setBusy(false);
    setWaking(false);
  };

  const retry = (index: number) => {
    const question = messages[index - 1];
    if (question?.role === 'user') void send(question.text, question.mode, messages.slice(0, index - 1));
  };

  // Show the answer as if it is being written. Skipped for reduced motion.
  useEffect(() => {
    if (!reveal) return;
    const total = messages.find((m) => m.id === reveal.id)?.text.length || 0;
    if (reveal.chars >= total || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setReveal(null);
      return;
    }
    const t = window.setTimeout(
      () => setReveal((r) => (r ? { ...r, chars: r.chars + Math.max(12, Math.ceil(total / 60)) } : r)), 28,
    );
    return () => window.clearTimeout(t);
  }, [reveal, messages]);

  // ── Chat list ────────────────────────────────────────────────────────────
  const openChat = (chat?: TutorConversation) => {
    const c = abortRef.current;
    abortRef.current = null;
    c?.abort();
    speech.stopSpeaking();
    setBusy(false);
    setWaking(false);
    setReveal(null);
    setChatId(chat?.id || newId());
    setMessages(chat?.messages || []);
    setShowHistory(false);
    setAtBottom(true);
    inputRef.current?.focus();
  };

  const deleteChat = (id: string) => {
    const next = chats.filter((c) => c.id !== id);
    setChats(next);
    saveChats(uid, next);
    // Otherwise the last chat would come back from the account on the next visit.
    if (!next.length) void clearTutorSession();
    if (id === chatId) openChat();
  };

  // ── Opening, closing, scrolling ──────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) { speech.stopAll(); return; }
    warmUpAiTutor();
    const t = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (menuOpen) setMenuOpen(false);
      else if (showHistory) setShowHistory(false);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, menuOpen, showHistory, onClose]);

  useEffect(() => {
    if (!isOpen || !request || handledRequest.current === request.id) return;
    handledRequest.current = request.id;
    if (request.prompt) void send(request.prompt, request.mode || 'tutor');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, request]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && atBottom) el.scrollTop = el.scrollHeight;
  }, [messages, reveal, busy, atBottom, isOpen, expanded]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input, isOpen, expanded]);

  const openSource = (src: TutorSource) => {
    if (src.lessonId && onOpenLesson?.(String(src.lessonId))) return;
    if (!src.courseSlug) return;
    onClose();
    navigate(`/courses/${encodeURIComponent(src.courseSlug)}?mode=learn${src.lessonId ? `&lesson=${encodeURIComponent(String(src.lessonId))}` : ''}`);
  };

  const modeLabel = MODES.find((m) => m.id === mode)?.label;
  const placeholder = speech.listening ? 'Listening…' : lessonTitle ? 'Ask about this lesson' : 'Ask anything about your studies';
  const groupedChats = useMemo(() => {
    const today = new Date().setHours(0, 0, 0, 0);
    return [
      { label: 'Today', items: chats.filter((c) => c.updatedAt >= today) },
      { label: 'Earlier', items: chats.filter((c) => c.updatedAt < today) },
    ].filter((g) => g.items.length);
  }, [chats]);

  if (!isOpen) return null;

  const historyList = (
    <nav aria-label="Past chats" className="flex-1 overflow-y-auto px-2 pb-4">
      {groupedChats.length === 0 && <p className="px-3 py-4 text-sm text-zinc-500 dark:text-zinc-400">Your chats will be listed here.</p>}
      {groupedChats.map((g) => (
        <div key={g.label} className="mt-3">
          <p className="px-3 pb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">{g.label}</p>
          {g.items.map((c) => (
            <div key={c.id} className={`group flex items-center rounded-lg ${c.id === chatId ? 'bg-zinc-200/80 dark:bg-zinc-800' : 'hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'}`}>
              <button type="button" onClick={() => openChat(c)} className="min-w-0 flex-1 cursor-pointer px-3 py-2 text-left">
                <span className="block truncate text-sm text-zinc-800 dark:text-zinc-100">{c.title}</span>
                {c.about && <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{c.about}</span>}
              </button>
              <button type="button" onClick={() => deleteChat(c.id)} aria-label={`Delete chat: ${c.title}`} className={`${iconButton} mr-1 h-8 w-8 sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover:opacity-100`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      ))}
    </nav>
  );

  const suggestionList = (
    <ul className="mt-7 w-full divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {context.suggestions.map((s) => (
        <li key={s.label}>
          <button
            type="button"
            onClick={() => void send(s.prompt, s.mode || 'tutor')}
            className="group flex w-full cursor-pointer items-center justify-between gap-3 px-1 py-3 text-left text-[15px] text-zinc-700 hover:text-indigo-700 dark:text-zinc-300 dark:hover:text-indigo-300"
          >
            {s.label}
            <ArrowUp className="h-4 w-4 shrink-0 rotate-45 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-300" />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <aside
      role="dialog"
      aria-label="KaizenQ tutor"
      data-kq-tutor
      className={`flex bg-[#faf9f7] font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 ${
        expanded
          ? 'fixed inset-0 z-[60]'
          : `fixed inset-y-0 right-0 z-[60] w-full border-l border-zinc-200 shadow-2xl sm:w-[440px] dark:border-zinc-800 ${docked ? 'xl:static xl:z-auto xl:shrink-0 xl:shadow-none' : ''}`
      }`}
    >
      {expanded && (
        <div className="hidden w-64 shrink-0 flex-col border-r border-zinc-200 bg-[#f3f1ec] md:flex dark:border-zinc-800 dark:bg-zinc-900">
          <div className="p-3">
            <button type="button" onClick={() => openChat()} className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-zinc-200/70 dark:hover:bg-zinc-800">
              <SquarePen className="h-4 w-4" /> New chat
            </button>
          </div>
          {historyList}
        </div>
      )}

      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <div className="flex h-14 shrink-0 items-center gap-1 px-3">
          <button type="button" onClick={() => setShowHistory((v) => !v)} aria-label="Past chats" title="Past chats" aria-expanded={showHistory} className={`${iconButton} ${expanded ? 'md:hidden' : ''}`}>
            <History className="h-[18px] w-[18px]" />
          </button>
          <p className="min-w-0 flex-1 truncate px-1 text-sm font-medium text-zinc-600 dark:text-zinc-300" title={context.label}>
            {messages.length ? chatTitle(messages[0].text) : context.label}
          </p>
          <button type="button" onClick={() => openChat()} disabled={!messages.length} aria-label="New chat" title="New chat" className={iconButton}>
            <SquarePen className="h-[18px] w-[18px]" />
          </button>
          <button type="button" onClick={() => setExpanded((v) => !v)} aria-label={expanded ? 'Smaller' : 'Full screen'} title={expanded ? 'Smaller' : 'Full screen'} className={`${iconButton} max-sm:hidden`}>
            {expanded ? <Minimize2 className="h-[18px] w-[18px]" /> : <Maximize2 className="h-[18px] w-[18px]" />}
          </button>
          <button type="button" onClick={onClose} aria-label="Close tutor" title="Close" className={iconButton}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {showHistory && (
          <div className="absolute inset-x-0 bottom-0 top-14 z-20 flex flex-col bg-[#faf9f7] dark:bg-zinc-950">{historyList}</div>
        )}

        {/* Conversation */}
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 60);
          }}
          className="flex-1 overflow-y-auto overscroll-contain"
        >
          <div className={`mx-auto flex min-h-full w-full max-w-3xl flex-col px-5 ${messages.length ? 'py-4' : 'justify-center py-8'}`}>
            {messages.length === 0 ? (
              <div>
                <img src="/brand/kaizenq-logo.webp" alt="" width="52" height="52" className="h-[52px] w-[52px] object-contain" />
                <h2 className="mt-5 text-balance font-heading text-2xl font-semibold leading-snug tracking-tight">
                  {firstName ? `Hi ${firstName}, what` : 'What'} shall we work on?
                </h2>
                {suggestionList}
              </div>
            ) : (
              <div className="space-y-6" aria-live="polite">
                {messages.map((m, i) => {
                  if (m.role === 'user') {
                    return (
                      <div key={m.id} className="ml-auto w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl bg-[#ebe8e1] px-4 py-2.5 text-[15px] leading-6 dark:bg-zinc-800">
                        {m.text}
                      </div>
                    );
                  }
                  const writing = reveal?.id === m.id;
                  const last = i === messages.length - 1;
                  return (
                    <div key={m.id} className="group/answer">
                      {m.error ? (
                        <p className="text-[15px] leading-7 text-zinc-600 dark:text-zinc-300">{m.text}</p>
                      ) : (
                        <TutorMarkdown text={writing ? m.text.slice(0, reveal.chars) : m.text} />
                      )}
                      {!writing && Boolean(m.sources?.length) && (
                        <details className="mt-3 text-sm">
                          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100">
                            <BookOpen className="h-4 w-4" />
                            From {m.sources!.length} {m.sources!.length === 1 ? 'lesson' : 'lessons'}
                            <ChevronDown className="h-3.5 w-3.5" />
                          </summary>
                          <ul className="mt-2 space-y-0.5">
                            {m.sources!.map((s) => (
                              <li key={s.index}>
                                <button type="button" onClick={() => openSource(s)} className="w-full cursor-pointer rounded-lg px-2 py-1.5 text-left hover:bg-zinc-200/60 dark:hover:bg-zinc-800">
                                  <span className="text-zinc-500 dark:text-zinc-400">{s.index}. </span>
                                  {s.moduleTitle || s.lessonTitle}
                                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">{s.courseTitle}</span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                      {!writing && (
                        <div className={`-ml-2 mt-1.5 flex items-center ${last ? '' : 'sm:opacity-0 sm:focus-within:opacity-100 sm:group-hover/answer:opacity-100'}`}>
                          {!m.error && (
                            <button
                              type="button"
                              className={iconButton}
                              aria-label="Copy answer"
                              title="Copy"
                              onClick={async () => {
                                if (!(await copyText(m.text))) return;
                                setCopiedId(m.id);
                                setTimeout(() => setCopiedId(null), 1600);
                              }}
                            >
                              {copiedId === m.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                            </button>
                          )}
                          {!m.error && speech.canSpeak && (
                            <button
                              type="button"
                              className={iconButton}
                              aria-label={speech.speakingId === m.id ? 'Stop reading' : 'Read aloud'}
                              title={speech.speakingId === m.id ? 'Stop reading' : 'Read aloud'}
                              onClick={() => (speech.speakingId === m.id ? speech.stopSpeaking() : speech.speak(m.id, m.text))}
                            >
                              {speech.speakingId === m.id ? <Square className="h-3.5 w-3.5 fill-current" /> : <Volume2 className="h-4 w-4" />}
                            </button>
                          )}
                          {last && !busy && (!m.error || m.failed) && (m.failed ? (
                            <button type="button" onClick={() => retry(i)} className="ml-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-200/60 dark:border-zinc-700 dark:hover:bg-zinc-800">
                              <RotateCcw className="h-4 w-4" /> Try again
                            </button>
                          ) : (
                            <button type="button" onClick={() => retry(i)} aria-label="Answer again" title="Answer again" className={iconButton}>
                              <RotateCcw className="h-4 w-4" />
                            </button>
                          ))}
                        </div>
                      )}
                      {last && !writing && !busy && Boolean(m.followups?.length) && (
                        <div className="mt-3 flex flex-col items-start gap-2">
                          {m.followups!.map((f) => (
                            <button key={f} type="button" onClick={() => void send(f)} className="cursor-pointer rounded-2xl border border-zinc-300 px-3.5 py-1.5 text-left text-sm text-zinc-700 hover:border-indigo-400 hover:text-indigo-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-indigo-500 dark:hover:text-indigo-300">
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                {busy && (
                  <div className="flex items-center gap-3 text-sm text-zinc-500 dark:text-zinc-400" role="status">
                    <img src="/brand/kaizenq-logo.webp" alt="" width="26" height="26" className="h-[26px] w-[26px] object-contain motion-safe:animate-pulse" />
                    {waking ? 'Starting the tutor. The first answer can take a minute.' : 'Thinking…'}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="relative mx-auto w-full max-w-3xl shrink-0 px-3 pb-3 sm:px-4 sm:pb-4">
          {!atBottom && messages.length > 0 && (
            <button
              type="button"
              aria-label="Go to the latest message"
              onClick={() => setAtBottom(true)}
              className="absolute -top-11 left-1/2 inline-flex h-9 w-9 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border border-zinc-300 bg-white text-zinc-600 shadow-md hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          )}
          {speech.error && <p role="alert" className="px-2 pb-2 text-sm text-rose-700 dark:text-rose-300">{speech.error}</p>}
          <form
            onSubmit={(e) => { e.preventDefault(); void send(input); }}
            className="rounded-2xl border border-zinc-300 bg-white p-2 shadow-sm focus-within:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:focus-within:border-indigo-400"
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={2000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              placeholder={placeholder}
              aria-label="Your question"
              className="block w-full resize-none border-0 bg-transparent px-2 py-1.5 text-base leading-6 text-zinc-900 outline-none placeholder:text-zinc-500 focus:ring-0 focus-visible:outline-none sm:text-[15px] dark:text-zinc-100 dark:placeholder:text-zinc-400"
            />
            <div className="mt-1 flex items-center gap-1">
              <div className="relative">
                <button
                  type="button"
                  aria-haspopup="true"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {modeLabel}
                  {prefs.telugu && <span className="text-zinc-400 dark:text-zinc-500">· Telugu mix</span>}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="absolute bottom-full left-0 z-20 mb-2 max-h-[60vh] w-72 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                      {MODES.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={mode === m.id}
                          onClick={() => { setMode(m.id); setMenuOpen(false); }}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <span>
                            <span className="block text-sm font-medium">{m.label}</span>
                            <span className="block text-xs text-zinc-500 dark:text-zinc-400">{m.hint}</span>
                          </span>
                          {mode === m.id && <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />}
                        </button>
                      ))}
                      <div className="my-1.5 border-t border-zinc-200 dark:border-zinc-700" />
                      {([
                        ['telugu', 'Mix in simple Telugu'],
                        ['steps', 'Teach step by step'],
                        ['voice', 'Read answers aloud'],
                      ] as const).map(([key, label]) => (
                        <label key={key} className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
                          {label}
                          <input
                            type="checkbox"
                            checked={prefs[key]}
                            onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                            className="h-4 w-4 accent-indigo-600"
                          />
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <span className="flex-1" />
              {speech.canListen && (
                <button
                  type="button"
                  onClick={speech.toggleListening}
                  disabled={busy}
                  aria-pressed={speech.listening}
                  aria-label={speech.listening ? 'Stop listening' : 'Ask by voice'}
                  title={speech.listening ? 'Stop listening' : 'Ask by voice'}
                  className={speech.listening ? `${iconButton} bg-rose-600 text-white hover:bg-rose-700 hover:text-white dark:text-white` : iconButton}
                >
                  <Mic className="h-[18px] w-[18px]" />
                </button>
              )}
              {busy || reveal ? (
                <button type="button" onClick={stop} aria-label="Stop" title="Stop" className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900">
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button type="submit" disabled={input.trim().length < 2} aria-label="Send" title="Send" className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:cursor-default disabled:opacity-40">
                  <ArrowUp className="h-5 w-5" />
                </button>
              )}
            </div>
          </form>
          <p className="pt-2 text-center text-xs text-zinc-500 dark:text-zinc-400">The tutor can make mistakes. Check important answers.</p>
        </div>
      </div>
    </aside>
  );
};
