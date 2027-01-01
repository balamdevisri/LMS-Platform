import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Editor, { loader, type Monaco } from '@monaco-editor/react';
import { AlignLeft, ChevronDown, Copy, RotateCcw, Settings2 } from 'lucide-react';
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
import { ActivityBar } from './ActivityBar';
import { CommandPalette, type Command } from './CommandPalette';
import { EditorTabs, type EditorTab } from './EditorTabs';
import { prepareMonaco } from './editorTheme';
import { EditorSkeleton } from './IdeSkeleton';
import { StatusBar } from './StatusBar';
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

const SAVE_DELAY_MS = 250;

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
  const [storedFileId, setActiveFileId] = useStored('kaizenq_ide_active_file_v1', '');
  const [openIds, setOpenIds] = useStored<string[]>('kaizenq_ide_open_files_v1', [], Array.isArray);
  const [scratchCode, setScratchCode] = useStored('kaizenq_ide_scratch_code_v1', '');
  const [scratchLanguage, setScratchLanguage] = useStored('kaizenq_ide_scratch_lang_v1', 'python', (v) => v in SUPPORTED_LANGUAGES);

  // Layout and preferences
  const [sideWidth, setSideWidth] = useStored('kaizenq_ide_problem_w_v1', 420, inRange(280, 640));
  const [resultHeight, setResultHeight] = useStored('kaizenq_ide_bottom_h_v1', 280, inRange(140, 560));
  const [fontSize, setFontSize] = useStored('kaizenq_ide_font_v1', 14, inRange(12, 22));
  const [assistMode, setAssistMode] = useStored<CodeAssistMode>('kaizenq_ide_assist_mode_v1', 'beginner', (v) => v === 'pro' || v === 'beginner');
  const [minimap, setMinimap] = useStored('kaizenq_ide_minimap_v1', false, (v) => typeof v === 'boolean');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(true);
  const [resultOpen, setResultOpen] = useState(true);
  const [paletteOpen, setPaletteOpen] = useState(false);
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
  const [editorApi, setEditorApi] = useState<{ editor: any; monaco: Monaco } | null>(null);
  const [editorFailed, setEditorFailed] = useState(false);
  const workspaceRef = useRef<HTMLElement>(null);
  const assistRef = useRef<ReturnType<typeof setupCodeAssist> | null>(null);
  const markRef = useRef<any>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  /** Goes up when code changes from outside the editor, so the editor follows. */
  const [revision, setRevision] = useState(0);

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
    setActiveFileId(LESSON_FILE_ID);
    setRevision((n) => n + 1);
  }, [initialCode, initialLanguage, setFiles, setActiveFileId]);

  const activeFile = files.find((f) => f.id === storedFileId);
  const activeFileId = activeFile?.id ?? '';
  const language = mode === 'problem' ? problemLanguage : activeFile?.language ?? scratchLanguage;
  const languageName = SUPPORTED_LANGUAGES[language]?.name || language;
  const codeKey = `${challenge.id}::${problemLanguage}`;
  const code = mode === 'problem'
    ? problemCodes[codeKey] ?? challenge.templates[problemLanguage] ?? ''
    : activeFile?.content ?? scratchCode;
  const isPreview = isPreviewLanguage(language);
  const documentKey = mode === 'problem' ? codeKey : `free::${activeFileId}`;

  const documentPath = `${documentKey}.${extensionFor(language)}`;

  const setCode = useCallback((next: string) => {
    if (mode === 'problem') setProblemCodes((prev) => ({ ...prev, [codeKey]: next }));
    else if (activeFileId) setFiles((prev) => prev.map((f) => (f.id === activeFileId ? { ...f, content: next } : f)));
    else setScratchCode(next);
  }, [mode, codeKey, activeFileId, setProblemCodes, setFiles, setScratchCode]);

  // The editor owns the text while the student types. React hears about it after
  // a short pause, so a key press never re-renders the workspace or saves every file.
  const typed = useRef<{ text: string; commit: (text: string) => void; timer: number } | null>(null);
  const following = useRef(false);
  const savedCode = useRef(code);
  savedCode.current = code;
  const flush = useCallback(() => {
    const pending = typed.current;
    if (!pending) return;
    typed.current = null;
    window.clearTimeout(pending.timer);
    pending.commit(pending.text);
  }, []);
  const onType = (text: string) => {
    if (following.current) return;
    if (typed.current) window.clearTimeout(typed.current.timer);
    typed.current = { text, commit: setCode, timer: window.setTimeout(flush, SAVE_DELAY_MS) };
  };
  const currentCode = () => typed.current?.text ?? savedCode.current;

  useLayoutEffect(() => flush(), [documentPath, flush]);
  useEffect(() => {
    const saveNow = () => flushSync(flush);
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', saveNow);
    return () => {
      window.removeEventListener('pagehide', saveNow);
      document.removeEventListener('visibilitychange', saveNow);
    };
  }, [flush]);

  // Opening another file, Reset and "Open code" change the text from outside.
  // It goes in as an edit, so Ctrl + Z still works.
  useEffect(() => {
    const model = editorApi?.editor.getModel();
    if (!model || model.getValue() === savedCode.current) return;
    following.current = true;
    model.pushStackElement();
    model.pushEditOperations([], [{ range: model.getFullModelRange(), text: savedCode.current }], () => null);
    model.pushStackElement();
    following.current = false;
  }, [documentPath, revision, editorApi]);

  /** Replaces the code and offers a way back. */
  const replaceCode = (next: string, message: string) => {
    const before = currentCode();
    const write = (text: string) => {
      flush();
      setCode(text);
      setRevision((n) => n + 1);
    };
    write(next);
    toast.success(message, { action: { label: 'Undo', onClick: () => write(before) } });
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
    if (!runRef.current) return;
    runRef.current.abort();
    runRef.current = null;
    setBusy(null);
    // Stopping ends the Python runtime; start a fresh one for the next run.
    if (language === 'python') window.setTimeout(warmUpPython, 300);
  }, [language]);
  useEffect(() => () => runRef.current?.abort(), []);

  // Results belong to the code that produced them.
  useEffect(() => {
    stop();
    setOutput(null);
    setTests(null);
    setAskedForInput(false);
    setTab(mode === 'problem' ? 'tests' : 'output');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `stop` changes only with the language
  }, [documentKey, language, mode]);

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
    setResultOpen(true);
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
    const source = currentCode();
    flush();
    if (!source.trim()) {
      toast.info('Write some code first.');
      return;
    }
    setTab('result');
    void start(submitted ? 'submit' : 'run', async (signal) => {
      const summary = await testRunner.runTests(challenge.id, language, source, { publicOnly: !submitted, signal, onStatus: setStatus });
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
          code: source,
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
    const source = currentCode();
    flush();
    if (!source.trim()) {
      toast.info('Write some code first.');
      return;
    }
    // Ask once; pressing Run again runs without input.
    if (inputPrompts(source).length > 0 && !stdin.trim() && !askedForInput) {
      setAskedForInput(true);
      setTab('input');
      setResultOpen(true);
      setMobilePane('result');
      return;
    }
    setTab('output');
    void start('run', async (signal) => {
      const result = await compileAndExecute(source, language, stdin, signal, setStatus);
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
    let live = true;
    const id = window.setTimeout(() => {
      void compileAndExecute(code, language).then((result) => live && setOutput(result));
    }, 400);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [mode, isPreview, code, language]);

  // Latest handlers for shortcuts registered once.
  const actions = useRef({ run, submit, flush });
  actions.current = { run, submit, flush };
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
        actions.current.flush();
        toast.success('Saved in this browser.');
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        e.stopPropagation();
        setPaletteOpen(true);
      } else if (e.key.toLowerCase() === 'b' && !e.shiftKey) {
        e.preventDefault();
        setSideOpen((open) => !open);
      } else if (e.key.toLowerCase() === 'j' && !e.shiftKey) {
        e.preventDefault();
        setResultOpen((open) => !open);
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
    let live = true;
    // The editor comes from a CDN. When that is blocked, a plain text box still works.
    loader.init().catch(() => live && setEditorFailed(true));
    return () => {
      live = false;
    };
  }, []);
  // Every opened file keeps its own undo history until the workspace closes.
  useEffect(() => () => editorApi?.monaco.editor.getModels().forEach((m: any) => m.dispose()), [editorApi]);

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
    const model = editorApi?.editor.getModel();
    if (!editorApi || !model) return;
    const line = errorText ? errorLine(errorText) : null;
    const valid = line !== null && line <= model.getLineCount();
    editorApi.monaco.editor.setModelMarkers(model, 'kaizenq-run', valid ? [{
      severity: editorApi.monaco.MarkerSeverity.Error,
      message: errorText.trim().split('\n').pop() || 'Error',
      startLineNumber: line,
      startColumn: model.getLineFirstNonWhitespaceColumn(line) || 1,
      endLineNumber: line,
      endColumn: model.getLineMaxColumn(line),
    }] : []);
    if (!valid) return;
    markRef.current = editorRef.current.createDecorationsCollection([
      { range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 }, options: { isWholeLine: true, className: 'kq-ide-error-line' } },
    ]);
  }, [errorText, editorApi, documentPath]);

  const goToLine = (line: number) => {
    setMobilePane('code');
    window.setTimeout(() => {
      editorRef.current?.revealLineInCenter(line);
      editorRef.current?.setPosition({ lineNumber: line, column: 1 });
      editorRef.current?.focus();
    }, 0);
  };

  const openFile = (id: string) => {
    flush();
    setActiveFileId(id);
    if (id) setOpenIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setMobilePane('code');
  };
  const closeFile = (id: string) => {
    flush();
    if (id === activeFileId) {
      const at = openIds.indexOf(id);
      setActiveFileId(openIds[at + 1] ?? openIds[at - 1] ?? '');
    }
    setOpenIds((prev) => prev.filter((open) => open !== id));
  };
  const selectProblem = (index: number) => {
    flush();
    setProblemIndex(index);
    setProblemTab('description');
    setMobilePane('side');
  };
  const copyCode = () => {
    void navigator.clipboard.writeText(currentCode()).then(
      () => toast.success('Code copied.'),
      () => toast.error('The browser did not allow copying.')
    );
  };
  const formatCode = async () => {
    const editor = editorRef.current;
    const format = editor?.getAction('editor.action.formatDocument');
    if (format?.isSupported()) {
      await format.run();
      return;
    }
    // No formatter for this language: only make the spacing consistent.
    await editor?.getAction('editor.action.indentationToSpaces')?.run();
    await editor?.getAction('editor.action.trimTrailingWhitespace')?.run();
    toast.success('Tabs became spaces, and extra spaces at line ends are gone.');
  };
  const resetCode = () => (mode === 'problem'
    ? replaceCode(challenge.templates[problemLanguage] ?? '', 'Starting code is back.')
    : replaceCode('', 'Editor cleared.'));

  const changeMode = (next: WorkspaceMode) => {
    flush();
    setSideOpen(true);
    setModeState(next);
    setSavedMode(next);
    setMobilePane(next === 'problem' ? 'side' : 'code');
  };

  const changeLanguage = (next: string) => {
    const source = currentCode();
    flush();
    if (mode === 'problem') {
      // Code pasted in another language moves with the switch.
      if (next === suggested && problemCodes[`${challenge.id}::${next}`] === undefined) {
        setProblemCodes((prev) => ({ ...prev, [`${challenge.id}::${next}`]: source }));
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
    openFile(id);
  };
  const newFile = () => {
    const extension = extensionFor(language);
    let n = 1;
    while (files.some((f) => f.name === `untitled_${n}.${extension}`)) n += 1;
    addFile(`untitled_${n}.${extension}`);
  };
  const fileById = (id: string) => {
    const file = files.find((f) => f.id === id)!;
    return id === activeFileId ? { ...file, content: currentCode() } : file;
  };
  const deleteFile = (id: string) => {
    const index = files.findIndex((f) => f.id === id);
    const removed = fileById(id);
    closeFile(id);
    setFiles((prev) => prev.filter((f) => f.id !== id));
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

  const sideResize = useResize(sideWidth, setSideWidth, {
    min: 280, max: 640, axis: 'x',
    preview: (n) => workspaceRef.current?.style.setProperty('--kq-side', `${n}px`),
  });
  const resultResize = useResize(resultHeight, setResultHeight, {
    min: 140, max: 560, axis: 'y', invert: true,
    preview: (n) => workspaceRef.current?.style.setProperty('--kq-result', `${n}px`),
  });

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
  const runButtons = { mode, busy, onRun: run, onStop: stop, onSubmit: submit };

  const editorTabs: EditorTab[] = mode === 'problem'
    ? [{ id: '', name: `solution.${extensionFor(language)}`, language, closable: false }]
    : [
        { id: '', name: `scratch.${extensionFor(scratchLanguage)}`, language: scratchLanguage, closable: false },
        ...files
          .filter((f) => openIds.includes(f.id) || f.id === activeFileId)
          .map((f) => ({ id: f.id, name: f.name, language: f.language, closable: true })),
      ];

  const commands: Command[] = paletteOpen ? [
    ...files.map((f) => ({
      id: `file-${f.id}`, label: f.name, group: 'File',
      run: () => {
        if (mode !== 'free') changeMode('free');
        openFile(f.id);
      },
    })),
    { id: 'run', label: 'Run code', group: 'Command', keys: 'Ctrl Enter', run },
    ...(mode === 'problem' ? [{ id: 'submit', label: 'Submit solution', group: 'Command', keys: 'Ctrl Shift Enter', run: submit }] : []),
    { id: 'format', label: 'Format code', group: 'Command', run: () => void formatCode() },
    { id: 'find', label: 'Find and replace', group: 'Command', keys: 'Ctrl H', run: () => {
      editorRef.current?.focus();
      editorRef.current?.getAction('editor.action.startFindReplaceAction')?.run();
    } },
    { id: 'copy', label: 'Copy code', group: 'Command', run: copyCode },
    ...(mode === 'free'
      ? [
          { id: 'new', label: 'New file', group: 'Command', run: newFile },
          { id: 'problems', label: 'Open practice problems', group: 'Command', run: () => changeMode('problem') },
        ]
      : [{ id: 'free', label: 'Open free coding', group: 'Command', run: () => changeMode('free') }]),
    { id: 'side', label: sideOpen ? 'Hide side panel' : 'Show side panel', group: 'Command', keys: 'Ctrl B', run: () => setSideOpen(!sideOpen) },
    { id: 'results', label: resultOpen ? 'Hide results' : 'Show results', group: 'Command', keys: 'Ctrl J', run: () => setResultOpen(!resultOpen) },
    { id: 'theme', label: isDark ? 'Use light theme' : 'Use dark theme', group: 'Command', run: toggleTheme },
    ...challenges.map((c, i) => ({
      id: `problem-${c.id}`, label: `${i + 1}. ${c.title}`, group: 'Problem',
      run: () => {
        if (mode !== 'problem') changeMode('problem');
        selectProblem(i);
      },
    })),
    ...languages.map((l) => ({ id: `lang-${l.key}`, label: l.name, group: 'Language', run: () => changeLanguage(l.key) })),
  ] : [];

  const iconButton = 'h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer';
  const border = 'border-slate-200 dark:border-slate-800';

  return (
    <div className="kq-ide h-[100dvh] w-full flex flex-col overflow-hidden bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
      <WorkspaceTopBar
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onBack={onBack && (() => {
          flushSync(flush);
          onBack();
        })}
        mode={mode}
        onModeChange={changeMode}
        challenges={challenges}
        problemIndex={problemIndex}
        solvedIds={solvedIds}
        onSelectProblem={selectProblem}
        onSearch={() => setPaletteOpen(true)}
      >
        <RunButtons {...runButtons} className="hidden md:flex ml-1.5" />
      </WorkspaceTopBar>

      <div className="md:hidden">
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

      <main ref={workspaceRef} className="flex-1 min-h-0 flex" style={{ '--kq-side': `${sideWidth}px`, '--kq-result': `${resultHeight}px` } as React.CSSProperties}>
        <ActivityBar
          mode={mode}
          sideOpen={sideOpen}
          resultOpen={resultOpen}
          onPick={(next) => (next === mode ? setSideOpen(!sideOpen) : changeMode(next))}
          onToggleResult={() => setResultOpen(!resultOpen)}
          onSearch={() => setPaletteOpen(true)}
        />

        <div className={`${mobilePane === 'side' ? 'flex-1' : 'hidden'} ${sideOpen ? 'md:block' : 'md:hidden'} md:flex-none ${mode === 'problem' ? 'md:w-[var(--kq-side)]' : 'md:w-60'} min-w-0 overflow-hidden md:border-r ${border}`}>
          {mode === 'problem' ? (
            <ProblemPanel
              key={challenge.id}
              challenge={challenge}
              activeTab={problemTab}
              onTabChange={setProblemTab}
              submissions={attempts[challenge.id] || []}
              onLoadCode={(a) => {
                const key = `${challenge.id}::${a.language}`;
                const before = key === codeKey ? currentCode() : problemCodes[key];
                flush();
                setProblemLanguage(a.language);
                setProblemCodes((prev) => ({ ...prev, [key]: a.code }));
                setRevision((n) => n + 1);
                setMobilePane('code');
                toast.success('Opened your submitted code.', {
                  action: {
                    label: 'Undo',
                    onClick: () => {
                      flush();
                      setProblemCodes(({ [key]: _opened, ...rest }) => (before === undefined ? rest : { ...rest, [key]: before }));
                      setRevision((n) => n + 1);
                    },
                  },
                });
              }}
            />
          ) : (
            <FilePanel
              files={files}
              activeId={activeFileId}
              scratchLanguage={scratchLanguage}
              onOpen={openFile}
              onCreate={(name) => addFile(name.includes('.') ? name : `${name}.${extensionFor(language)}`)}
              onRename={(id, name) => {
                flush();
                setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, name, language: languageFromName(name, f.language) } : f)));
              }}
              onDuplicate={(id) => {
                const f = fileById(id);
                addFile(f.name.replace(/(\.[^.]*)?$/, '_copy$1'), f.content, f.language);
              }}
              onDownload={downloadFile}
              onDelete={deleteFile}
            />
          )}
        </div>

        {mode === 'problem' && sideOpen && (
          <div {...sideResize} aria-label="Resize problem panel" className="kq-ide-handle hidden md:block w-1.5 -mx-[3px] z-10 shrink-0 cursor-col-resize" />
        )}

        <div className={`${mobilePane === 'side' ? 'hidden md:flex' : 'flex'} flex-1 min-w-0 flex-col`}>
          <section aria-label="Code editor" className={`${mobilePane === 'code' ? 'flex' : 'hidden md:flex'} flex-1 min-h-0 flex-col overflow-hidden`}>
            <div className={`relative z-20 h-10 shrink-0 flex items-center border-b ${border} bg-slate-50 dark:bg-slate-950`}>
              <EditorTabs
                tabs={editorTabs}
                activeId={mode === 'problem' ? '' : activeFileId}
                onOpen={openFile}
                onClose={closeFile}
                onNew={mode === 'free' ? newFile : undefined}
              />
              <div className="flex shrink-0 items-center gap-0.5 px-1.5">
                {suggested && (
                  <button type="button" onClick={() => changeLanguage(suggested)} className="hidden sm:block px-2 text-[13px] font-medium text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer">
                    Switch to {SUPPORTED_LANGUAGES[suggested]?.name}?
                  </button>
                )}
                <select
                  aria-label="Language"
                  value={language}
                  onChange={(e) => changeLanguage(e.target.value)}
                  className="h-8 max-w-32 rounded-md bg-slate-50 dark:bg-slate-950 px-1.5 text-[13px] font-medium text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {languages.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}
                </select>
                <button type="button" className={`${iconButton} max-sm:hidden`} title="Copy code" aria-label="Copy code" onClick={copyCode}>
                  <Copy className="w-4 h-4" aria-hidden />
                </button>
                <button type="button" className={iconButton} title="Format code" aria-label="Format code" onClick={() => void formatCode()}>
                  <AlignLeft className="w-4 h-4" aria-hidden />
                </button>
                <button type="button" className={iconButton} title={mode === 'problem' ? 'Go back to the starting code' : 'Clear the editor'} aria-label={mode === 'problem' ? 'Reset code' : 'Clear the editor'} onClick={resetCode}>
                  <RotateCcw className="w-4 h-4" aria-hidden />
                </button>
                <div ref={settingsRef} className="relative" onKeyDown={(e) => e.key === 'Escape' && setSettingsOpen(false)}>
                  <button type="button" className={iconButton} title="Editor settings" aria-label="Editor settings" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(!settingsOpen)}>
                    <Settings2 className="w-4 h-4" aria-hidden />
                  </button>
                  {settingsOpen && (
                    <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-lg space-y-4 text-sm">
                      <label className="block">
                        <span className="flex justify-between"><span>Text size</span><span className="tabular-nums">{fontSize}px</span></span>
                        <input type="range" min={12} max={22} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="mt-2 w-full accent-indigo-600" />
                      </label>
                      <label className="flex items-center gap-2.5 cursor-pointer">
                        <input type="checkbox" checked={minimap} onChange={(e) => setMinimap(e.target.checked)} className="w-4 h-4 accent-indigo-600" />
                        Show a small map of the file
                      </label>
                      {!isAssessment && (
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input type="checkbox" checked={assistMode === 'pro'} onChange={(e) => setAssistMode(e.target.checked ? 'pro' : 'beginner')} className="mt-0.5 w-4 h-4 accent-indigo-600" />
                          <span>AI suggestions while typing<span className="block text-slate-500 dark:text-slate-400">For Python. Leave this off while you are learning the basics.</span></span>
                        </label>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex-1 min-h-0">
              {editorFailed ? (
                <textarea
                  key={`${documentPath}#${revision}`}
                  aria-label="Code editor"
                  defaultValue={code}
                  spellCheck={false}
                  onChange={(e) => onType(e.target.value)}
                  style={{ fontSize }}
                  className="h-full w-full resize-none bg-white dark:bg-[#0d1426] p-4 font-mono leading-relaxed outline-none"
                />
              ) : (
                <Editor
                  height="100%"
                  path={documentPath}
                  language={monacoLanguage(language)}
                  theme={isDark ? 'kaizenq-dark' : 'kaizenq-light'}
                  defaultValue={code}
                  loading={<EditorSkeleton />}
                  beforeMount={prepareMonaco}
                  onChange={(v) => onType(v ?? '')}
                  onMount={(editor, monaco) => {
                    editorRef.current = editor;
                    setEditorApi({ editor, monaco });
                    editor.onDidBlurEditorText(() => actions.current.flush());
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
                    guides: { bracketPairs: 'active', indentation: true },
                    minimap: { enabled: minimap },
                    stickyScroll: { enabled: false },
                    // Suggestions are drawn above every panel instead of being cut off.
                    fixedOverflowWidgets: true,
                    smoothScrolling: true,
                    cursorBlinking: 'smooth',
                    cursorSmoothCaretAnimation: 'on',
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    padding: { top: 12, bottom: 12 },
                    wordWrap: 'on',
                    ariaLabel: 'Code editor',
                  }}
                />
              )}
            </div>
          </section>

          {resultOpen && <div {...resultResize} aria-label="Resize results panel" className="kq-ide-handle hidden md:block h-1.5 -my-[3px] z-10 shrink-0 cursor-row-resize" />}

          <section aria-label="Results" className={`${mobilePane === 'result' ? 'flex flex-1' : 'hidden'} ${resultOpen ? 'md:flex' : 'md:hidden'} min-h-0 md:flex-none md:h-[var(--kq-result)] flex-col overflow-hidden md:border-t ${border}`}>
            <Tabs label="Results" tabs={resultTabs} active={tab} onChange={setTab}>
              <button type="button" title="Hide results (Ctrl + J)" aria-label="Hide results" onClick={() => setResultOpen(false)} className={`${iconButton} max-md:hidden`}>
                <ChevronDown className="w-4 h-4" aria-hidden />
              </button>
            </Tabs>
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

      <StatusBar
        editor={editorApi?.editor}
        monaco={editorApi?.monaco ?? null}
        language={languageName}
        note={busy ? status : 'Saved in this browser as you type'}
      />

      <div className="md:hidden shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5">
        <RunButtons {...runButtons} />
      </div>

      {paletteOpen && <CommandPalette commands={commands} onClose={() => setPaletteOpen(false)} />}
    </div>
  );
};
