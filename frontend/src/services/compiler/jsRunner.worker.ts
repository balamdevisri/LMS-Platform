/// <reference lib="webworker" />
/**
 * Runs student JavaScript off the main thread, so an endless loop can be
 * stopped by terminating the worker instead of freezing the page.
 */
import type { RunnerMessage, RunnerRequest } from './runnerTypes';
import { formatConsoleArgs } from './consoleFormat';

const scope = self as unknown as DedicatedWorkerGlobalScope;
const nativeSetTimeout = scope.setTimeout.bind(scope);
const nativeSetInterval = scope.setInterval.bind(scope);
const nativeClear = scope.clearTimeout.bind(scope);
const post = (message: RunnerMessage) => scope.postMessage(message);

const describeError = (err: unknown, headerLines: number): string => {
  if (!(err instanceof Error)) return `Uncaught ${String(err)}`;
  const head = `${err.name}: ${err.message}`;
  const match = /<anonymous>:(\d+):(\d+)/.exec(err.stack || '');
  const line = match ? Number(match[1]) - headerLines : 0;
  return line > 0 ? `${head}\n    at line ${line}` : head;
};

scope.onmessage = async (event: MessageEvent<RunnerRequest>) => {
  const { id, code, stdin } = event.data;
  const lines = stdin ? stdin.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n') : [];
  let cursor = 0;
  const nextLine = (): string | null => (cursor < lines.length ? lines[cursor++] : null);
  const write = (text: string) => post({ id, type: 'stdout', text });

  const pending = new Set<number>();
  let asyncError: unknown;
  let failed = false;
  const fail = (err: unknown) => {
    if (!failed) {
      failed = true;
      asyncError = err;
    }
  };
  const later = (fn: (...a: any[]) => void, ms = 0, ...args: any[]) => {
    const handle = nativeSetTimeout(() => {
      try {
        fn(...args);
      } catch (err) {
        fail(err);
      }
      pending.delete(handle);
    }, ms);
    pending.add(handle);
    return handle;
  };
  const every = (fn: (...a: any[]) => void, ms = 0, ...args: any[]) => {
    const handle = nativeSetInterval(() => {
      try {
        fn(...args);
      } catch (err) {
        fail(err);
      }
    }, ms);
    pending.add(handle);
    return handle;
  };
  const clear = (handle?: number) => {
    if (handle === undefined) return;
    nativeClear(handle);
    pending.delete(handle);
  };

  const log = (...args: unknown[]) => write(`${formatConsoleArgs(args)}\n`);
  const consoleShim = {
    log,
    info: log,
    debug: log,
    warn: log,
    error: log,
    table: log,
    dir: log,
    assert: (ok: unknown, ...rest: unknown[]) => {
      if (!ok) log('Assertion failed:', ...rest);
    },
    time: () => {},
    timeEnd: () => {},
    group: log,
    groupEnd: () => {},
  };
  const stdinEvents = (name: string, fn: (value?: string) => void) => {
    if (name === 'data' && lines.length) later(() => fn(lines.join('\n')));
    if (name === 'end') later(() => fn(), 1);
  };
  const processShim = {
    argv: ['node', 'index.js'],
    env: {},
    platform: 'browser',
    stdin: {
      setEncoding: () => {},
      resume: () => {},
      on: stdinEvents,
    },
    stdout: { write: (text: unknown) => write(String(text)) },
    nextTick: (fn: () => void) => queueMicrotask(fn),
    hrtime: { bigint: () => BigInt(Math.round(performance.now() * 1e6)) },
    exit: () => {
      throw new ExitSignal();
    },
  };
  const modules: Record<string, unknown> = {
    fs: { readFileSync: () => lines.join('\n') },
    readline: {
      createInterface: () => {
        const api = {
          on: (name: string, fn: (value?: string) => void) => {
            if (name === 'line') later(() => { let l; while ((l = nextLine()) !== null) fn(l); });
            if (name === 'close') later(() => fn(), 1);
            return api;
          },
          question: (prompt: string, fn: (value: string) => void) => {
            write(prompt);
            const answer = nextLine();
            if (answer === null) throw new Error('EOF when reading a line');
            later(() => fn(answer));
          },
          close: () => {},
        };
        return api;
      },
    },
  };
  const requireShim = (name: string) => {
    const found = modules[name.replace(/^node:/, '')];
    if (!found) throw new Error(`Module "${name}" is not available in the browser runner.`);
    return found;
  };
  const promptShim = (text = '') => {
    if (text) write(text);
    const answer = nextLine();
    if (answer === null) throw new Error('EOF when reading a line');
    return answer;
  };

  post({ id, type: 'started' });
  const startedAt = performance.now();
  const onRejection = (e: PromiseRejectionEvent) => {
    e.preventDefault();
    fail(e.reason);
  };
  scope.addEventListener('unhandledrejection', onRejection);

  // The Function constructor puts the parameter list on two lines before the body.
  const HEADER_LINES = 2;
  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const run = new AsyncFunction(
      'console', 'process', 'require', 'prompt', 'setTimeout', 'setInterval',
      'clearTimeout', 'clearInterval', 'module', 'exports', 'input',
      code
    );
    const moduleShim = { exports: {} };
    await run(
      consoleShim, processShim, requireShim, promptShim, later, every,
      clear, clear, moduleShim, moduleShim.exports, stdin
    );
    do {
      await new Promise((resolve) => nativeSetTimeout(resolve, 5));
    } while (pending.size > 0 && !failed);
  } catch (err) {
    fail(err);
  }
  scope.removeEventListener('unhandledrejection', onRejection);
  const exited = asyncError instanceof ExitSignal;
  post({
    id,
    type: 'done',
    error: failed && !exited ? describeError(asyncError, HEADER_LINES) : null,
    timeMs: performance.now() - startedAt,
  });
};

class ExitSignal extends Error {}
