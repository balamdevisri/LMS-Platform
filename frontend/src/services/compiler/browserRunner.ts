import type { RunnerMessage, RunnerRequest } from './runnerTypes';

export interface BrowserRunResult {
  stdout: string;
  error: string | null;
  timeMs: number;
}

/** Thrown when a browser runtime cannot be loaded, so the caller can use the cloud. */
export class RunnerUnavailableError extends Error {}

const TIME_LIMIT_MS = 10_000;
const LOAD_LIMIT_MS = 60_000;
const MAX_OUTPUT = 200_000;

type Kind = 'javascript' | 'python';

const workers: Partial<Record<Kind, Worker>> = {};
let nextId = 1;

const createWorker = (kind: Kind): Worker =>
  kind === 'python'
    ? new Worker(new URL('./pyRunner.worker.ts', import.meta.url), { type: 'module' })
    : new Worker(new URL('./jsRunner.worker.ts', import.meta.url), { type: 'module' });

let pythonReady = false;

const stop = (kind: Kind) => {
  if (kind === 'python') pythonReady = false;
  workers[kind]?.terminate();
  delete workers[kind];
};

/** One run at a time per language: a new run waits for the previous one. */
const queues: Record<Kind, Promise<unknown>> = {
  javascript: Promise.resolve(),
  python: Promise.resolve(),
};

function runOnce(
  kind: Kind,
  code: string,
  stdin: string,
  signal?: AbortSignal,
  onStatus?: (text: string) => void
): Promise<BrowserRunResult> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Run stopped', 'AbortError'));
      return;
    }
    const worker = (workers[kind] ??= createWorker(kind));
    const id = nextId++;
    let stdout = '';
    let startedAt = performance.now();

    const finish = (settle: () => void, killWorker = false) => {
      clearTimeout(timer);
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
      if (killWorker) stop(kind);
      settle();
    };
    const elapsed = () => performance.now() - startedAt;
    const onAbort = () =>
      finish(() => reject(new DOMException('Run stopped', 'AbortError')), true);
    const onError = (event: ErrorEvent) =>
      finish(() => reject(new RunnerUnavailableError(event.message || 'Runner failed')), true);
    const onMessage = (event: MessageEvent<RunnerMessage>) => {
      const message = event.data;
      if (message.id !== id) return;
      switch (message.type) {
        case 'started':
          startedAt = performance.now();
          if (kind === 'python') pythonReady = true;
          onStatus?.('Running');
          clearTimeout(timer);
          timer = setTimeout(
            () =>
              finish(
                () =>
                  resolve({
                    stdout,
                    error: `Time limit exceeded: stopped after ${TIME_LIMIT_MS / 1000} seconds. Check for a loop that never ends.`,
                    timeMs: elapsed(),
                  }),
                true
              ),
            TIME_LIMIT_MS
          );
          break;
        case 'stdout':
          stdout += message.text;
          if (stdout.length > MAX_OUTPUT) {
            finish(
              () =>
                resolve({
                  stdout: stdout.slice(0, MAX_OUTPUT),
                  error: 'Output limit exceeded: the program printed too much text.',
                  timeMs: elapsed(),
                }),
              true
            );
          }
          break;
        case 'unavailable':
          finish(() => reject(new RunnerUnavailableError(message.reason)), true);
          break;
        case 'done':
          finish(() => resolve({ stdout, error: message.error, timeMs: message.timeMs }));
          break;
      }
    };

    let timer = setTimeout(
      () => finish(() => reject(new RunnerUnavailableError('Runtime took too long to load')), true),
      LOAD_LIMIT_MS
    );
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    signal?.addEventListener('abort', onAbort, { once: true });
    worker.postMessage({ id, code, stdin } satisfies RunnerRequest);
  });
}

export function runInBrowser(
  kind: Kind,
  code: string,
  stdin = '',
  signal?: AbortSignal,
  onStatus?: (text: string) => void
): Promise<BrowserRunResult> {
  if (kind === 'python' && !pythonReady) onStatus?.('Getting Python ready (first time only)');
  const run = queues[kind].then(() => runOnce(kind, code, stdin, signal, onStatus));
  queues[kind] = run.catch(() => {});
  return run;
}

/** Starts downloading Python early so the student's first run is quick. */
export function warmUpPython(): void {
  if (typeof Worker === 'undefined' || workers.python) return;
  void runInBrowser('python', '').catch(() => {});
}

const loadSql = async () => {
  const [{ default: initSqlJs }, { default: wasmUrl }] = await Promise.all([
    import('sql.js'),
    import('sql.js/dist/sql-wasm.wasm?url'),
  ]);
  return initSqlJs({ locateFile: () => wasmUrl });
};
let sqlReady: ReturnType<typeof loadSql> | null = null;

export function formatTable(columns: string[], rows: unknown[][]): string {
  const cells = rows.map((row) => row.map((v) => (v === null ? 'NULL' : String(v))));
  const widths = columns.map((c, i) => Math.max(c.length, ...cells.map((r) => r[i].length)));
  const line = (values: string[]) => values.map((v, i) => v.padEnd(widths[i])).join('  ').trimEnd();
  return [
    line(columns),
    widths.map((w) => '-'.repeat(w)).join('  '),
    ...cells.map(line),
    `(${rows.length} ${rows.length === 1 ? 'row' : 'rows'})`,
  ].join('\n');
}

/** Runs SQL in a fresh in-memory SQLite database. */
export async function runSql(code: string): Promise<BrowserRunResult> {
  let SQL;
  try {
    SQL = await (sqlReady ??= loadSql());
  } catch (err) {
    sqlReady = null;
    throw new RunnerUnavailableError(String(err));
  }
  const database = new SQL.Database();
  const startedAt = performance.now();
  try {
    const results = database.exec(code);
    const stdout = results.length
      ? results.map((r) => formatTable(r.columns, r.values)).join('\n\n')
      : 'Statements ran. No rows returned.';
    return { stdout, error: null, timeMs: performance.now() - startedAt };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { stdout: '', error: `SQL error: ${message}`, timeMs: performance.now() - startedAt };
  } finally {
    database.close();
  }
}
