/// <reference lib="webworker" />
/**
 * Runs student Python in the browser with Pyodide (CPython compiled to
 * WebAssembly). It is downloaded once from jsDelivr, the CDN the Monaco
 * editor already loads from, and then cached by the browser.
 */
import type { RunnerMessage, RunnerRequest } from './runnerTypes';

const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/';
const scope = self as unknown as DedicatedWorkerGlobalScope;
const post = (message: RunnerMessage) => scope.postMessage(message);

const RUNNER = `
import sys, types, traceback, linecache

def _kq_run(src):
    sys.argv = ['main.py']
    lines = [l + '\\n' for l in src.split('\\n')]
    linecache.cache['main.py'] = (len(src), None, lines, 'main.py')
    module = types.ModuleType('__main__')
    previous = sys.modules.get('__main__')
    sys.modules['__main__'] = module
    try:
        exec(compile(src, 'main.py', 'exec'), module.__dict__)
        return None
    except SystemExit as e:
        return None if e.code in (None, 0) else 'Program exited with code ' + str(e.code)
    except SyntaxError as e:
        return ''.join(traceback.format_exception_only(type(e), e))
    except BaseException as e:
        return ''.join(traceback.format_exception(type(e), e, e.__traceback__.tb_next))
    finally:
        sys.stdout.flush()
        sys.stderr.flush()
        if previous is not None:
            sys.modules['__main__'] = previous

_kq_run
`;

let ready: Promise<{ py: any; run: (src: string) => string | null }> | null = null;

const load = () => {
  ready ??= (async () => {
    const { loadPyodide } = await import(/* @vite-ignore */ `${PYODIDE_BASE}pyodide.mjs`);
    const py = await loadPyodide({ indexURL: PYODIDE_BASE });
    return { py, run: py.runPython(RUNNER) };
  })();
  return ready;
};

scope.onmessage = async (event: MessageEvent<RunnerRequest>) => {
  const { id, code, stdin } = event.data;
  let runtime;
  try {
    runtime = await load();
  } catch (err) {
    ready = null;
    post({ id, type: 'unavailable', reason: String(err) });
    return;
  }
  const { py, run } = runtime;
  try {
    await py.loadPackagesFromImports(code, { messageCallback: () => {} });
  } catch {
    // Unknown imports surface as a normal ModuleNotFoundError below.
  }

  const lines = stdin ? stdin.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n') : [];
  let cursor = 0;
  py.setStdin({ stdin: () => (cursor < lines.length ? lines[cursor++] : null), isatty: false });
  const decoder = new TextDecoder();
  const write = (bytes: Uint8Array) => {
    post({ id, type: 'stdout', text: decoder.decode(bytes, { stream: true }) });
    return bytes.length;
  };
  py.setStdout({ write, isatty: false });
  py.setStderr({ write, isatty: false });

  post({ id, type: 'started' });
  const startedAt = performance.now();
  let error: string | null;
  try {
    error = run(code) ?? null;
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }
  post({ id, type: 'done', error, timeMs: performance.now() - startedAt });
};
