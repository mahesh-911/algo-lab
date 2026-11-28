/**
 * Minimal key-value store on IndexedDB. localStorage is capped at ~5 MB, too small for
 * multi-million-number inputs; IndexedDB stores typed arrays natively.
 * Every function degrades to a no-op if storage is unavailable (private mode, blocked).
 */
const DB_NAME = 'algo-lab';
const STORE = 'kv';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        if (typeof indexedDB === 'undefined') { resolve(null); return; }
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest | void): Promise<T | undefined> {
  return openDb().then((db) => new Promise<T | undefined>((resolve) => {
    if (!db) { resolve(undefined); return; }
    try {
      const tx = db.transaction(STORE, mode);
      const req = op(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? (req.result as T) : undefined);
      tx.onerror = () => resolve(undefined);
      tx.onabort = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  }));
}

/** The latest value seen for each key (loaded or saved this session), so a share link can be built synchronously. */
const latest = new Map<string, unknown>();
export const peek = (key: string): unknown => latest.get(key);

export const storageAvailable = async (): Promise<boolean> => (await openDb()) !== null;
export const load = async <T>(key: string) => { const v = await run<T>('readonly', (s) => s.get(key)); if (v !== undefined && !latest.has(key)) latest.set(key, v); return v; };
export const save = (key: string, value: unknown) => { latest.set(key, value); return run<void>('readwrite', (s) => { s.put(value, key); }); };
export const clearAll = () => { latest.clear(); return run<void>('readwrite', (s) => { s.clear(); }); };

// ---- Throttled saving: at most one write per key per `delay`, with the latest value. ----

const pending = new Map<string, { value: unknown; timer: ReturnType<typeof setTimeout> }>();

export function saveSoon(key: string, value: unknown, delay = 500): void {
  latest.set(key, value);
  const p = pending.get(key);
  if (p) { p.value = value; return; }
  const timer = setTimeout(() => { const cur = pending.get(key); pending.delete(key); if (cur) void save(key, cur.value); }, delay);
  pending.set(key, { value, timer });
}

/** Write everything queued right now (page being hidden, closed, or the screen locking). */
export function flushPending(): void {
  for (const [key, p] of pending) { clearTimeout(p.timer); void save(key, p.value); }
  pending.clear();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushPending(); });
  window.addEventListener('pagehide', flushPending);
}
