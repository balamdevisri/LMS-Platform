import type { CompilationResult, LanguageConfig } from './compilerService';

/**
 * Compiled languages (Java, C, C++, Go...) need a real compiler, so they run on
 * the free public Judge0 and Wandbox services. Both have slow spells and
 * outages: Judge0 is asked first, Wandbox joins if it fails or is slow, and the
 * first real answer wins.
 */
const JUDGE0_URL = 'https://ce.judge0.com/submissions?base64_encoded=true&wait=true';
const WANDBOX_URL = 'https://wandbox.org/api/compile.json';
const HEDGE_AFTER_MS = 4_000;
const CLOUD_LIMIT_MS = 45_000;

const WANDBOX_COMPILERS: Record<string, string> = {
  python: 'cpython-3.12.16',
  javascript: 'nodejs-20.17.0',
  typescript: 'typescript-5.6.2',
  java: 'openjdk-jdk-21+35',
  c: 'gcc-13.2.0-c',
  cpp: 'gcc-13.2.0',
  go: 'go-1.23.12',
  rust: 'rust-1.85.1',
  csharp: 'mono-6.12.0.199',
  php: 'php-8.3.12',
  ruby: 'ruby-3.4.9',
  bash: 'bash',
  swift: 'swift-6.0.1',
  lua: 'lua-5.4.7',
  perl: 'perl-5.40.0',
};

const encode = (text: string) => {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
};
const decode = (text?: string | null) =>
  text
    ? new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, '')), (c) => c.charCodeAt(0)))
    : '';

async function postJson(url: string, body: unknown, signal: AbortSignal): Promise<any> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function runOnJudge0(
  code: string,
  config: LanguageConfig,
  stdin: string,
  signal: AbortSignal
): Promise<CompilationResult> {
  const data = await postJson(
    JUDGE0_URL,
    { source_code: encode(code), language_id: config.judge0Id, stdin: encode(stdin) },
    signal
  );
  const status = Number(data.status?.id);
  // 13 and 14 are faults on Judge0's side, not in the student's code.
  if (!status || status < 3 || status > 12) throw new Error('Judge0 could not run the code');
  const compileOutput = decode(data.compile_output) || null;
  const success = status === 3;
  const stderr = success
    ? null
    : (status !== 6 && decode(data.stderr)) ||
      (status === 6 ? null : data.status?.description || 'The program stopped with an error');
  return {
    success,
    stdout: decode(data.stdout),
    stderr,
    compileOutput: status === 6 ? compileOutput : null,
    executionTimeMs: Math.round(Number(data.time || 0) * 1000),
    memoryKb: data.memory ?? undefined,
    exitCode: data.exit_code ?? undefined,
    engine: 'judge0',
  };
}

/** Wandbox saves Java as prog.java, where a public top-level class cannot compile. */
export const prepareForWandbox = (code: string, langKey: string): string =>
  langKey === 'java'
    ? code.replace(/^([ \t]*)public\s+((?:final\s+|abstract\s+)?(?:class|interface|enum|record)\s)/m, '$1$2')
    : code;

async function runOnWandbox(
  code: string,
  config: LanguageConfig,
  stdin: string,
  signal: AbortSignal
): Promise<CompilationResult> {
  const startedAt = performance.now();
  const data = await postJson(
    WANDBOX_URL,
    { compiler: WANDBOX_COMPILERS[config.key], code: prepareForWandbox(code, config.key), stdin },
    signal
  );
  const exitCode = Number(data.status || 0);
  const success = exitCode === 0 && !data.signal;
  const ranProgram = Boolean(data.program_output || data.program_error || data.signal);
  const compileOutput = !success && !ranProgram ? data.compiler_error || data.compiler_output || null : null;
  return {
    success,
    stdout: data.program_output || '',
    stderr:
      success || compileOutput
        ? null
        : data.program_error || data.signal || `Program exited with code ${exitCode}`,
    compileOutput,
    executionTimeMs: Math.round(performance.now() - startedAt),
    exitCode,
    engine: 'wandbox',
  };
}

export async function runInCloud(
  code: string,
  config: LanguageConfig,
  stdin = '',
  externalSignal?: AbortSignal
): Promise<CompilationResult> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (externalSignal?.aborted) abort();
  externalSignal?.addEventListener('abort', abort, { once: true });
  const limit = setTimeout(abort, CLOUD_LIMIT_MS);
  let hedge: ReturnType<typeof setTimeout> | undefined;

  try {
    const attempts: Promise<CompilationResult>[] = [];
    let judge: Promise<CompilationResult> | null = null;
    if (config.judge0Id) {
      judge = runOnJudge0(code, config, stdin, controller.signal);
      attempts.push(judge);
    }
    if (WANDBOX_COMPILERS[config.key]) {
      const headStart = new Promise<void>((resolve) => {
        if (!judge) return resolve();
        hedge = setTimeout(resolve, HEDGE_AFTER_MS);
        judge.catch(() => resolve());
      });
      attempts.push(
        headStart.then(() => runOnWandbox(code, config, stdin, controller.signal))
      );
    }
    return await Promise.any(attempts);
  } catch (err) {
    if (externalSignal?.aborted) throw new DOMException('Run stopped', 'AbortError');
    return {
      success: false,
      stdout: '',
      stderr: `The online ${config.name} compiler is not answering right now. Your code is safe. Please try again in a minute.`,
      compileOutput: null,
      executionTimeMs: 0,
      serviceUnavailable: true,
      engine: 'judge0',
    };
  } finally {
    clearTimeout(limit);
    clearTimeout(hedge);
    externalSignal?.removeEventListener('abort', abort);
    controller.abort();
  }
}
