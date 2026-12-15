/**
 * Where uploaded files live in mock mode. The main mock db stays small (JSON in localStorage);
 * file contents (data URLs, up to ~13MB each) go to IndexedDB, which has no 5MB limit.
 * Where IndexedDB is unavailable (tests, private mode, old browsers) the same API works from memory.
 */
export interface BlobStore {
  set(key: string, dataUrl: string): Promise<void>;
  get(key: string): Promise<string | undefined>;
  delete(key: string): Promise<void>;
  clear(): Promise<void>;
}

const STORE = "blobs";

function openDb(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function request<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function createBlobStore(name: string): BlobStore {
  const memory = new Map<string, string>();
  let dbPromise: Promise<IDBDatabase | null> | null = null;

  /** Resolves to null (not an error) when IndexedDB cannot be used, so callers fall back to memory. */
  const getDb = () =>
    (dbPromise ??=
      typeof indexedDB === "undefined" ? Promise.resolve(null) : openDb(name).catch(() => null));

  return {
    async set(key, dataUrl) {
      memory.set(key, dataUrl);
      const db = await getDb();
      if (db) await request(db, "readwrite", (s) => s.put(dataUrl, key)).catch(() => undefined);
    },
    async get(key) {
      const hit = memory.get(key);
      if (hit !== undefined) return hit;
      const db = await getDb();
      if (!db) return undefined;
      const found = await request<string | undefined>(db, "readonly", (s) => s.get(key)).catch(
        () => undefined,
      );
      if (found !== undefined) memory.set(key, found);
      return found;
    },
    async delete(key) {
      memory.delete(key);
      const db = await getDb();
      if (db) await request(db, "readwrite", (s) => s.delete(key)).catch(() => undefined);
    },
    async clear() {
      memory.clear();
      const db = await getDb();
      if (db) await request(db, "readwrite", (s) => s.clear()).catch(() => undefined);
    },
  };
}
