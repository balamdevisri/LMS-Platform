// Stale-chunk recovery after a deploy.
//
// Many deploys in one day invalidate the lazy chunk hashes an open tab
// holds. The browser then fails the dynamic import with one of several
// message shapes (Chrome/Safari/Firefox, JS or CSS, or the SPA fallback
// serving index.html for a deleted .js file -> MIME type error). The old
// checks matched only two messages and used a permanent 'true' flag, so
// a second stale hit in the same tab fell through to the
// "Learning Experience Notice" error boundary with no recovery.
//
// Recovery rule: reload at most once per interval per key (timestamped,
// so a later deploy can recover again), clear the key on a successful
// load, and treat legacy non-numeric flags ('true') as expired.

const CHUNK_ERROR_PATTERNS: RegExp[] = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /chunkloaderror/i,
  /loading chunk [\w-]+ failed/i,
  /loading css chunk/i,
  /unable to preload css/i,
  // Deleted chunk -> SPA fallback returns index.html for a .js request.
  /failed to load module script.*mime type/i,
  /expected a javascript(?:-or-wasm)? module script.*mime type/i,
  /disallowed mime type/i,
  // Deleted chunk -> plain 404 from the static host.
  /(?:failed to fetch|load failed|networkerror).*\.m?js\b/i,
  /\b404\b.*\.m?js\b/i,
  /\.m?js\b.*\b404\b/i,
];

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const e = error as { name?: unknown; message?: unknown };
  const msg = `${typeof e.name === 'string' ? e.name : ''} ${
    typeof e.message === 'string' ? e.message : String(error)
  }`;
  return CHUNK_ERROR_PATTERNS.some((re) => re.test(msg));
}

export const CHUNK_RELOAD_INTERVAL_MS = 15000;

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

/**
 * Returns true (and records the attempt) when a reload is allowed now:
 * no prior attempt, a legacy 'true' flag, or the last attempt is older
 * than the interval. Returns false inside the interval so a genuinely
 * broken chunk cannot reload-loop.
 */
export function claimChunkReload(
  key: string,
  now: number = Date.now(),
  storage: StorageLike | null = defaultStorage(),
  intervalMs: number = CHUNK_RELOAD_INTERVAL_MS,
): boolean {
  if (!storage) return true;
  try {
    const raw = storage.getItem(key);
    const last = raw === null ? 0 : Number(raw);
    // Legacy flags stored 'true' (Number -> NaN): treat as expired so
    // tabs stuck from an earlier deploy can recover on the next hit.
    if (Number.isFinite(last) && last > 0 && now - last <= intervalMs) {
      return false;
    }
    storage.setItem(key, String(now));
    return true;
  } catch {
    return true;
  }
}

export function clearChunkReload(
  key: string,
  storage: StorageLike | null = defaultStorage(),
): void {
  try {
    storage?.removeItem(key);
  } catch {
    // storage unavailable; nothing to clear
  }
}
