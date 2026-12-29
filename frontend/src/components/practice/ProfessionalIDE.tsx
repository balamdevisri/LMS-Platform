import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Editor, { type Monaco } from '@monaco-editor/react';
import { AlignLeft, Copy, RotateCcw, Settings2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '../../contexts/ThemeContext';
import {
  ChallengeProvider,
  TestRunner,
  type Attempt,
  type TestRunSummary,
} from '../../services/practice/practiceEngine';
import { HARNESS_LANGUAGES } from '../../services/practice/testHarness';
import {
  compileAndExecute,
  detectLanguage,
  isPreviewLanguage,
  SUPPORTED_LANGUAGES,
  type CompilationResult,
} from '../../services/compiler/compilerService';
import { warmUpPython } from '../../services/compiler/browserRunner';
import { recordActivity } from '../../services/studentActivityService';
import { generateCodeFlowSteps } from '../../utils/codeFlowGenerator';
import { setupCodeAssist, type CodeAssistMode } from '../../utils/setupCodeAssist';
import { ProblemPanel, type ProblemTab } from './ProblemPanel';
import { FilePanel } from './FilePanel';
import { Tabs } from './IdeTabs';
import { LanguageLogo } from './LanguageLogo';
import { CodeFlow, ProgramOutput, RunningNote, TestCaseList, TestResult } from './ResultPanel';
import { RunButtons, WorkspaceTopBar, type WorkspaceMode } from './WorkspaceTopBar';
import {
  errorLine,
  extensionFor,
  inputPrompts,
  languageFromName,
  monacoLanguage,
  useResize,
  useStored,
  type WorkspaceFile,
} from './ideHelpers';

interface ProfessionalIDEProps {
  initialProblemId?: string;
  initialCode?: string;
  initialLanguage?: string;
  onBack?: () => void;
  isAssessment?: boolean;
}

type ResultTab = 'tests' | 'result' | 'output' | 'input' | 'flow';
type MobilePane = 'side' | 'code' | 'result';

const LESSON_FILE_ID = 'from-lesson';
const challenges = new ChallengeProvider().getChallenges();
const testRunner = new TestRunner();

const isRecord = (v: any) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const inRange = (min: number, max: number) => (v: any) => typeof v === 'number' && v >= min && v <= max;

function defineThemes(monaco: Monaco) {
  monaco.editor.defineTheme('kaizenq-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: { 'editor.background': '#0f172a', 'editor.lineHighlightBackground': '#1e293b80', 'editorGutter.background': '#0f172a' },
  });
}

export const ProfessionalIDE: React.FC<ProfessionalIDEProps> = ({
  initialProblemId, initialCode, initialLanguage, onBack, isAssessment = false,
}) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const [savedMode, setSavedMode] = useStored<WorkspaceMode>('kaizenq_ide_mode_v1', 'problem', (v) => v === 'problem' || v === 'free');
  const [mode, setModeState] = useState<WorkspaceMode>(
    initialCode !== undefined ? 'free' : initialProblemId ? 'problem' : savedMode
  );

  // Problems
  const [problemIndex, setProblemIndex] = useState(() => Math.max(0, challenges.findIndex((c) => c.id === initialProblemId)));
  const challenge = challenges[problemIndex];
  const [problemTab, setProblemTab] = useState<ProblemTab>('description');
  const [problemLanguage, setProblemLanguage] = useStored('kaizenq_ide_problem_lang_v1', 'python', (v) => HARNESS_LANGUAGES.includes(v));
  const [problemCodes, setProblemCodes] = useStored<Record<string, string>>('kaizenq_ide_problem_codes_v1', {}, isRecord);
  const [attempts, setAttempts] = useStored<Record<string, Attempt[]>>('kaizenq_ide_problem_subs_v1', {}, isRecord);

  // Free coding
  const [files, setFiles] = useStored<WorkspaceFile[]>('kaizenq_antigravity_ide_files_v3', [], Array.isArray);
  const [activeFileId, setActiveFileId] = useState(initialCode !== undefined ? LESSON_FILE_ID : '');
  const [scratchCode, setScratchCode] = useStored('kaizenq_ide_scratch_code_v1', '');
  const [scratchLanguage, setScratchLanguage] = useStored('kaizenq_ide_scratch_lang_v1', 'python', (v) => v in SUPPORTED_LANGUAGES);

  // Layout and preferences
  const [sideWidth, setSideWidth] = useStored('kaizenq_ide_problem_w_v1', 420, inRange(280, 640));
  const [resultHeight, setResultHeight] = useStored('kaizenq_ide_bottom_h_v1', 280, inRange(140, 560));
  const [fontSize, setFontSize] = useStored('kaizenq_ide_font_v1', 14, inRange(12, 22));
  const [assistMode, setAssistMode] = useStored<CodeAssistMode>('kaizenq_ide_assist_mode_v1', 'beginner', (v) => v === 'pro' || v === 'beginner');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobilePane>(initialCode !== undefined ? 'code' : 'side');

  // Running
  const [tab, setTab] = useState<ResultTab>(mode === 'problem' ? 'tests' : 'output');
  const [busy, setBusy] = useState<'run' | 'submit' | null>(null);
  const [status, setStatus] = useState('');
  const [output, setOutput] = useState<CompilationResult | null>(null);
  const [tests, setTests] = useState<{ summary: TestRunSummary; submitted: boolean } | null>(null);
  const [stdin, setStdin] = useState('');
  const [askedForInput, setAskedForInput] = useState(false);
  const runRef = useRef<AbortController | null>(null);

  const editorRef = useRef<any>(null);
  const assistRef = useRef<ReturnType<typeof setupCodeAssist> | null>(null);
  const markRef = useRef<any>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  // Code opened from a lesson gets its own file, so the scratch file is never overwritten.
  // Reloading the page keeps the student's edits, because the origin is still the same.
  useEffect(() => {
    if (initialCode === undefined) return;
    const language = initialLanguage && SUPPORTED_LANGUAGES[initialLanguage] ? initialLanguage : detectLanguage(initialCode).languageKey;
    setFiles((prev) => {
      if (prev.some((f) => f.id === LESSON_FILE_ID && f.origin === initialCode)) return prev;
      const lesson = { id: LESSON_FILE_ID, name: `lesson_example.${extensionFor(language)}`, language, content: initialCode, origin: initialCode };
      return [lesson, ...prev.filter((f) => f.id !== LESSON_FILE_ID)];
    });
  }, [initialCode, initialLanguage, setFiles]);

  const activeFile = files.find((f) => f.id === activeFileId);
  const language = mode === 'problem' ? problemLanguage : activeFile?.language ?? scratchLanguage;
  const languageName = SUPPORTED_LANGUAGES[language]?.name || language;
  const codeKey = `${challenge.id}::${problemLanguage}`;
  const code = mode === 'problem'
    ? problemCodes[codeKey] ?? challenge.templates[problemLanguage] ?? ''
    : activeFile?.content ?? scratchCode;
  const isPreview = isPreviewLanguage(language);
  const documentKey = mode === 'problem' ? codeKey : `free::${activeFileId}`;

  const setCode = useCallback((next: string) => {
    if (mode === 'problem') setProblemCodes((prev) => ({ ...prev, [codeKey]: next }));
    else if (activeFile) setFiles((prev) => prev.map((f) => (f.id === activeFile.id ? { ...f, content: next } : f)));
    else setScratchCode(next);
  }, [mode, codeKey, activeFile, setProblemCodes, setFiles, setScratchCode]);

  /** Replaces the code and offers a way back. */
  const replaceCode = (next: string, message: string) => {
    const before = code;
    const restore = setCode;
    setCode(next);
    toast.success(message, { action: { label: 'Undo', onClick: () => restore(before) } });
  };

  const prompts = useMemo(() => (mode === 'free' ? inputPrompts(code) : []), [mode, code]);
  const solvedIds = useMemo(
    () => new Set(Object.keys(attempts).filter((id) => attempts[id]?.some((a) => a.result === 'Passed'))),
    [attempts]
  );
  const flowSteps = useMemo(() => (tab === 'flow' ? generateCodeFlowSteps(code, language, null) : []), [tab, code, language]);

  // Offer to switch when the code is clearly in another language; never switch by itself.
  const [suggested, setSuggested] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => {
      const found = code.trim().length >= 20 ? detectLanguage(code) : null;
      const usable = found && found.confidence >= 40 && found.languageKey !== language
        && (mode === 'free' || (HARNESS_LANGUAGES as string[]).includes(found.languageKey))
        // TypeScript and JavaScript, or C and C++, are too alike to judge from a snippet.
        && ![['typescript', 'javascript'], ['c', 'cpp'], ['react', 'javascript'], ['react', 'typescript']]
          .some((pair) => pair.includes(found.languageKey) && pair.includes(language));
      setSuggested(usable ? found.languageKey : null);
    }, 600);
    return () => window.clearTimeout(id);
  }, [code, language, mode]);

  const stop = useCallback(() => {
    runRef.current?.abort();
    runRef.current = null;
    setBusy(null);
  }, []);
  useEffect(() => () => runRef.current?.abort(), []);

  // Results belong to the code that produced them.
  useEffect(() => {
    stop();
    setOutput(null);
    setTests(null);
    setAskedForInput(false);
    setTab(mode === 'problem' ? 'tests' : 'output');
  }, [documentKey, language, mode, stop]);

  // Load Python in the background so the first run is quick.
  useEffect(() => {
    if (language !== 'python') return;
    const id = window.setTimeout(warmUpPython, 1200);
    return () => window.clearTimeout(id);
  }, [language]);

  /** Runs one job at a time; a stopped or replaced job never shows its result. */
  const start = async (kind: 'run' | 'submit', job: (signal: AbortSignal) => Promise<() => void>) => {
    runRef.current?.abort();
    const controller = new AbortController();
    runRef.current = controller;
    setBusy(kind);
    // A stopped run must not leave older results on screen.
    setTests(null);
    setOutput(null);
    setStatus(kind === 'submit' ? 'Checking all tests' : 'Running your code');
    setMobilePane('result');
    try {
      const show = await job(controller.signal);
      if (!controller.signal.aborted) show();
    } catch (err: any) {
      if (controller.signal.aborted) return;
      console.error('[IDE] Run failed', err);
      toast.error('Your code could not be run. Please try again.');
    } finally {
      if (runRef.current === controller) {
        runRef.current = null;
        setBusy(null);
      }
    }
  };

  const runTests = (submitted: boolean) => {
    if (busy) return;
    if (!code.trim()) {
      toast.info('Write some code first.');
      return;
    }
    setTab('result');
    void start(submitted ? 'submit' : 'run', async (signal) => {
      const summary = await testRunner.runTests(challenge.id, language, code, { publicOnly: !submitted, signal, onStatus: setStatus });
      return () => {
        setTests({ summary, submitted });
        if (!summary.judged) return;
        recordActivity({
          type: submitted ? 'code_submit' : 'code_run',
          ref: `${challenge.id}_${language}`,
          title: `${challenge.title} (${languageName})`,
          result: `${summary.passedCount}/${summary.totalCount} tests passed`,
        });
        if (!submitted) return;
        const attempt: Attempt = {
          id: `sub-${Date.now()}`,
          timestamp: new Date().toISOString(),
          code,
          language,
          result: summary.passed ? 'Passed' : 'Failed',
          passedCount: summary.passedCount,
          failedCount: summary.failedCount,
          totalCount: summary.totalCount,
          runTimeMs: Math.round(summary.runTimeMs),
        };
        setAttempts((prev) => ({ ...prev, [challenge.id]: [attempt, ...(prev[challenge.id] || [])].slice(0, 25) }));
      };
    });
  };

  const runProgram = () => {
    if (busy) return;
    if (!code.trim()) {
      toast.info('Write some code first.');
      return;
    }
    // Ask once; pressing Run again runs without input.
    if (prompts.length > 0 && !stdin.trim() && !askedForInput) {
      setAskedForInput(true);
      setTab('input');
      setMobilePane('result');
      return;
    }
    setTab('output');
    void start('run', async (signal) => {
      const result = await compileAndExecute(code, language, stdin, signal, setStatus);
      return () => {
        setOutput(result);
        if (result.serviceUnavailable) return;
        recordActivity({
          type: 'code_run', ref: `free_${language}`, title: `Free coding (${languageName})`,
          result: result.success ? 'Ran without errors' : 'Stopped with an error',
        });
      };
    });
  };

  const run = mode === 'problem' ? () => runTests(false) : runProgram;
  const submit = () => {
    if (mode === 'problem') runTests(true);
  };

  // Web pages update while typing. Everything else waits for Run.
  useEffect(() => {
    if (mode !== 'free' || !isPreview || !code.trim()) return;
    const id = window.setTimeout(() => {
      void compileAndExecute(code, language).then(setOutput);
    }, 400);
    return () => window.clearTimeout(id);
  }, [mode, isPreview, code, language]);

  // Latest handlers for shortcuts registered once.
  const actions = useRef({ run, submit });
  actions.current = { run, submit };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (e.shiftKey) actions.current.submit();
        else actions.current.run();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        toast.info('Your code saves by itself in this browser.');
      }
    };
    // Capture, so the editor does not insert a new line on Ctrl + Enter.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  useEffect(() => {
    assistRef.current?.updateOptions({ mode: assistMode, isAssessment });
  }, [assistMode, isAssessment]);
  useEffect(() => () => assistRef.current?.dispose(), []);

  useEffect(() => {
    if (!settingsOpen) return;
    const close = (e: MouseEvent) => {
      if (!settingsRef.current?.contains(e.target as Node)) setSettingsOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [settingsOpen]);

  // Mark the line an error came from until the next run.
  const errorText = mode === 'problem'
    ? tests?.summary.judged ? tests.summary.error || '' : ''
    : output && !output.success && !output.serviceUnavailable ? `${output.compileOutput || ''}\n${output.stderr || ''}` : '';
  useEffect(() => {
    markRef.current?.clear();
    const line = errorText && errorLine(errorText);
    if (!line || !editorRef.current) return;
    markRef.current = editorRef.current.createDecorationsCollection([
      { range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 }, options: { isWholeLine: true, className: 'kq-ide-error-line' } },
    ]);
  }, [errorText]);

  const goToLine = (line: number) => {
    setMobilePane('code');
    window.setTimeout(() => {
      editorRef.current?.revealLineInCenter(line);
      editorRef.current?.setPosition({ lineNumber: line, column: 1 });
      editorRef.current?.focus();
    }, 0);
  };

  const changeMode = (next: WorkspaceMode) => {
    setModeState(next);
    setSavedMode(next);
    setMobilePane(next === 'problem' ? 'side' : 'code');
  };

  const changeLanguage = (next: string) => {
    if (mode === 'problem') {
      // Code pasted in another language moves with the switch.
      if (next === suggested && problemCodes[`${challenge.id}::${next}`] === undefined) {
        setProblemCodes((prev) => ({ ...prev, [`${challenge.id}::${next}`]: code }));
      }
      setProblemLanguage(next);
    } else if (activeFile) {
      const name = `${activeFile.name.replace(/\.[^.]*$/, '')}.${extensionFor(next)}`;
      setFiles((prev) => prev.map((f) => (f.id === activeFile.id ? { ...f, language: next, name } : f)));
    } else {
      setScratchLanguage(next);
    }
    setSuggested(null);
  };

  const addFile = (name: string, content = '', fileLanguage = language) => {
    const id = `file-${Date.now()}`;
    setFiles((prev) => [...prev, { id, name, language: languageFromName(name, fileLanguage), content }]);
    setActiveFileId(id);
    setMobilePane('code');
  };
  const fileById = (id: string) => files.find((f) => f.id === id)!;
  const deleteFile = (id: string) => {
    const index = files.findIndex((f) => f.id === id);
    const removed = files[index];
    setFiles((prev) => prev.filter((f) => f.id !== id));
    if (activeFileId === id) setActiveFileId('');
    toast.success(`Deleted ${removed.name}`, {
      action: { label: 'Undo', onClick: () => setFiles((prev) => [...prev.slice(0, index), removed, ...prev.slice(index)]) },
    });
  };
  const downloadFile = (id: string) => {
    const file = fileById(id);
    const url = URL.createObjectURL(new Blob([file.content], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
  };

  const sideResize = useResize(sideWidth, setSideWidth, { min: 280, max: 640, axis: 'x' });
  const resultResize = useResize(resultHeight, setResultHeight, { min: 140, max: 560, axis: 'y', invert: true });

  const languages = mode === 'problem'
    ? HARNESS_LANGUAGES.map((key) => SUPPORTED_LANGUAGES[key])
    : Object.values(SUPPORTED_LANGUAGES);
  const resultTabs: { id: ResultTab; label: string }[] = mode === 'problem'
    ? [{ id: 'tests', label: 'Tests' }, { id: 'result', label: 'Result' }, { id: 'flow', label: 'Code steps' }]
    : [
        { id: 'output', label: isPreview ? 'Preview' : 'Output' },
        ...(isPreview ? [] : [{ id: 'input' as const, label: 'Input' }]),
        { id: 'flow', label: 'Code steps' },
      ];
  const sideLabel = mode === 'problem' ? 'Problem' : 'Files';
  const toolButton = 'h-8 inline-flex items-center gap-1.5 rounded-lg px-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer';
  const runButtons = { mode, busy, onRun: run, onStop: stop, onSubmit: submit };

  return (
    <div className="kq-ide h-[100dvh] w-full flex flex-col overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <WorkspaceTopBar
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onBack={onBack}
        mode={mode}
        onModeChange={changeMode}
        challenges={challenges}
        problemIndex={problemIndex}
        solvedIds={solvedIds}
        onSelectProblem={(i) => {
          setProblemIndex(i);
          setProblemTab('description');
          setMobilePane('side');
        }}
      >
        <RunButtons {...runButtons} className="hidden md:flex ml-1.5" />
      </WorkspaceTopBar>

      <div className="md:hidden bg-white dark:bg-slate-900">
        <Tabs
          label="Editor sections"
          active={mobilePane}
          onChange={setMobilePane}
          tabs={[
            { id: 'side', label: sideLabel },
            { id: 'code', label: 'Code' },
            { id: 'result', label: mode === 'problem' ? 'Tests' : 'Output' },
          ]}
        />
      </div>

      <main className="flex-1 min-h-0 flex md:p-2" style={{ '--kq-side': `${mode === 'problem' ? sideWidth : 240}px`, '--kq-result': `${resultHeight}px` } as React.CSSProperties}>
        <div className={`${mobilePane === 'side' ? 'flex-1' : 'hidden'} md:block md:flex-none md:w-[var(--kq-side)] min-w-0 overflow-hidden md:rounded-xl md:border border-slate-200 dark:border-slate-800`}>
          {mode === 'problem' ? (
            <ProblemPanel
              key={challenge.id}
              challenge={challenge}
              activeTab={problemTab}
              onTabChange={setProblemTab}
              submissions={attempts[challenge.id] || []}
              onLoadCode={(a) => {
                const key = `${challenge.id}::${a.language}`;
                const before = problemCodes[key];
                setProblemLanguage(a.language);
                setProblemCodes((prev) => ({ ...prev, [key]: a.code }));
                setMobilePane('code');
                toast.success('Opened your submitted code.', {
                  action: {
                    label: 'Undo',
                    onClick: () => setProblemCodes(({ [key]: _opened, ...rest }) => (before === undefined ? rest : { ...rest, [key]: before })),
                  },
                });
              }}
            />
          ) : (
            <FilePanel
              files={files}
              activeId={activeFileId}
              scratchLanguage={scratchLanguage}
              onOpen={(id) => {
                setActiveFileId(id);
                setMobilePane('code');
              }}
              onCreate={(name) => addFile(name.includes('.') ? name : `${name}.${extensionFor(language)}`)}
              onRename={(id, name) => setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, name, language: languageFromName(name, f.language) } : f)))}
              onDuplicate={(id) => {
                const f = fileById(id);
                addFile(f.name.replace(/(\.[^.]*)?$/, '_copy$1'), f.content, f.language);
              }}
              onDownload={downloadFile}
              onDelete={deleteFile}
            />
          )}
        </div>

        {mode === 'problem'
          ? <div {...sideResize} aria-label="Resize problem panel" className="kq-ide-handle hidden md:block w-2 shrink-0 cursor-col-resize" />
          : <div className="hidden md:block w-2 shrink-0" />}

        <div className={`${mobilePane === 'side' ? 'hidden md:flex' : 'flex'} flex-1 min-w-0 flex-col`}>
          <section aria-label="Code editor" className={`${mobilePane === 'code' ? 'flex' : 'hidden md:flex'} flex-1 min-h-0 flex-col overflow-hidden bg-white dark:bg-slate-900 md:rounded-xl md:border border-slate-200 dark:border-slate-800`}>
            <div className="relative z-20 h-11 shrink-0 flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 px-3">
              <LanguageLogo langKey={language} />
              <select
                aria-label="Language"
                value={language}
                onChange={(e) => changeLanguage(e.target.value)}
                className="h-8 rounded-lg bg-transparent dark:bg-slate-900 px-1.5 text-sm font-medium text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {languages.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}
              </select>
              {suggested && (
                <button type="button" onClick={() => changeLanguage(suggested)} className="min-w-0 truncate text-sm font-medium text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer">
                  Switch to {SUPPORTED_LANGUAGES[suggested]?.name}?
                </button>
              )}
              <div className="ml-auto flex items-center">
                <button
                  type="button"
                  className={toolButton}
                  title="Copy code"
                  onClick={() => {
                    void navigator.clipboard.writeText(code).then(
                      () => toast.success('Code copied.'),
                      () => toast.error('The browser did not allow copying.')
                    );
                  }}
                >
                  <Copy className="w-4 h-4" aria-hidden /><span className="sr-only xl:not-sr-only">Copy</span>
                </button>
                <button type="button" className={toolButton} title="Tidy up spacing" onClick={() => editorRef.current?.getAction('editor.action.formatDocument')?.run()}>
                  <AlignLeft className="w-4 h-4" aria-hidden /><span className="sr-only xl:not-sr-only">Format</span>
                </button>
                <button
                  type="button"
                  className={toolButton}
                  title={mode === 'problem' ? 'Go back to the starting code' : 'Clear the editor'}
                  onClick={() => (mode === 'problem'
                    ? replaceCode(challenge.templates[problemLanguage] ?? '', 'Starting code is back.')
                    : replaceCode('', 'Editor cleared.'))}
                >
                  <RotateCcw className="w-4 h-4" aria-hidden /><span className="sr-only xl:not-sr-only">{mode === 'problem' ? 'Reset' : 'Clear'}</span>
                </button>
                <div ref={settingsRef} className="relative" onKeyDown={(e) => e.key === 'Escape' && setSettingsOpen(false)}>
                  <button type="button" className={toolButton} title="Editor settings" aria-label="Editor settings" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(!settingsOpen)}>
                    <Settings2 className="w-4 h-4" aria-hidden />
                  </button>
                  {settingsOpen && (
                    <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-lg space-y-4 text-sm">
                      <label className="block">
                        <span className="flex justify-between"><span>Text size</span><span className="tabular-nums">{fontSize}px</span></span>
                        <input type="range" min={12} max={22} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="mt-2 w-full accent-indigo-600" />
                      </label>
                      {!isAssessment && (
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input type="checkbox" checked={assistMode === 'pro'} onChange={(e) => setAssistMode(e.target.checked ? 'pro' : 'beginner')} className="mt-0.5 w-4 h-4 accent-indigo-600" />
                          <span>AI suggestions while typing<span className="block text-slate-500 dark:text-slate-400">For Python. Leave this off while you are learning the basics.</span></span>
                        </label>
                      )}
                      <p className="text-slate-600 dark:text-slate-400">Ctrl + Enter runs your code. Ctrl + Shift + Enter submits it.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex-1 min-h-0">
              <Editor
                height="100%"
                path={`${documentKey}.${extensionFor(language)}`}
                language={monacoLanguage(language)}
                theme={isDark ? 'kaizenq-dark' : 'light'}
                value={code}
                loading={<RunningNote text="Loading the editor" />}
                beforeMount={defineThemes}
                onChange={(v) => setCode(v ?? '')}
                onMount={(editor, monaco) => {
                  editorRef.current = editor;
                  assistRef.current?.dispose();
                  assistRef.current = setupCodeAssist(monaco, editor, { mode: assistMode, isAssessment });
                }}
                options={{
                  fontSize,
                  lineHeight: Math.round(fontSize * 1.6),
                  fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
                  glyphMargin: false,
                  lineNumbersMinChars: 3,
                  tabSize: 4,
                  quickSuggestions: !isAssessment,
                  suggestOnTriggerCharacters: !isAssessment,
                  inlineSuggest: { enabled: !isAssessment && assistMode === 'pro' },
                  bracketPairColorization: { enabled: true },
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  padding: { top: 14, bottom: 14 },
                  wordWrap: 'on',
                  ariaLabel: 'Code editor',
                }}
              />
            </div>
          </section>

          <div {...resultResize} aria-label="Resize results panel" className="kq-ide-handle hidden md:block h-2 shrink-0 cursor-row-resize" />

          <section aria-label="Results" className={`${mobilePane === 'result' ? 'flex flex-1' : 'hidden md:flex'} min-h-0 md:flex-none md:h-[var(--kq-result)] flex-col overflow-hidden bg-white dark:bg-slate-900 md:rounded-xl md:border border-slate-200 dark:border-slate-800`}>
            <Tabs label="Results" tabs={resultTabs} active={tab} onChange={setTab} />
            <div role="tabpanel" className="flex-1 min-h-0 overflow-y-auto p-4">
              {tab === 'tests' && <TestCaseList challenge={challenge} />}
              {tab === 'result' && (
                busy ? <RunningNote text={status} />
                  : tests ? (
                    <TestResult
                      {...tests}
                      onGoToLine={goToLine}
                      onNext={problemIndex < challenges.length - 1 ? () => setProblemIndex(problemIndex + 1) : undefined}
                    />
                  )
                  : <p className="text-sm text-slate-600 dark:text-slate-400">Press Run to try the sample tests.</p>
              )}
              {tab === 'output' && (busy ? <RunningNote text={status} /> : <ProgramOutput result={output} onGoToLine={goToLine} />)}
              {tab === 'input' && (
                <label className="block text-sm text-slate-700 dark:text-slate-300">
                  {prompts.length > 0
                    ? <>Your code asks for: {prompts.join(', ')}. Type each value on its own line, then press Run.</>
                    : 'If your code reads input, type each value on its own line.'}
                  <textarea
                    value={stdin}
                    onChange={(e) => setStdin(e.target.value)}
                    rows={5}
                    spellCheck={false}
                    className="mt-2 block w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono text-[13px] text-slate-900 dark:text-white"
                  />
                </label>
              )}
              {tab === 'flow' && <CodeFlow steps={flowSteps} onGoToLine={goToLine} />}
            </div>
          </section>
        </div>
      </main>

      <div className="md:hidden shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5">
        <RunButtons {...runButtons} />
      </div>
    </div>
  );
};
