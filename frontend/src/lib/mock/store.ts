import { createBlobStore, type BlobStore } from "./blobStore";
import { DB_VERSION, type Db } from "./db";
import { buildSeed } from "./seed";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createMemoryStorage(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

export interface MockStore {
  /** Read-only query. Returns a deep copy so callers (React Query) can never mutate the db. */
  query<T>(fn: (db: Readonly<Db>) => T): T;
  /**
   * Run a mutation atomically: works on a copy, and only commits + persists if `fn` does not throw.
   * A thrown error (validation, conflict, ...) leaves the db untouched, including audit logs.
   */
  transact<T>(fn: (db: Db) => T): T;
  /** Re-seed the db and persist it. */
  reset(): void;
  /** Binary blobs (document files as data URLs) live outside the main db (IndexedDB, memory fallback). */
  setBlob(key: string, dataUrl: string): Promise<void>;
  getBlob(key: string): Promise<string | undefined>;
  deleteBlob(key: string): Promise<void>;
}

export interface MockStoreOptions {
  storage?: StorageLike;
  /** Custom blob store (tests); defaults to IndexedDB with an in-memory fallback. */
  blobs?: BlobStore;
  key?: string;
  seed?: () => Db;
}

const DEFAULT_KEY = "mediflow.mock.db";

function defaultStorage(): StorageLike {
  if (typeof window !== "undefined") {
    try {
      const probe = "__mediflow_probe__";
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      return window.localStorage;
    } catch {
      /* private mode / disabled: fall through to memory */
    }
  }
  return createMemoryStorage();
}

export function createMockStore(opts: MockStoreOptions = {}): MockStore {
  const key = opts.key ?? DEFAULT_KEY;
  const seed = opts.seed ?? (() => buildSeed());
  let storage: StorageLike | null = null;
  let db: Db | null = null;
  const blobs = opts.blobs ?? createBlobStore(`${key}.blobs`);

  const getStorage = () => (storage ??= opts.storage ?? defaultStorage());

  function persist() {
    try {
      getStorage().setItem(key, JSON.stringify(db));
    } catch {
      /* quota exceeded: keep working in memory */
    }
  }

  function load(): Db {
    if (db) return db;
    try {
      const raw = getStorage().getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Db;
        if (parsed.version === DB_VERSION) {
          // Collections added after a user's data was saved start empty instead of wiping their demo data.
          parsed.intakes ??= [];
          parsed.extractions ??= [];
          // The page was closed while the (mock) AI was reading a document: don't leave it spinning forever.
          for (const d of parsed.documents ?? [])
            if (d.status === "processing") {
              d.status = "failed";
              d.processingError = "Reading was interrupted. Please try again.";
            }
          return (db = parsed);
        }
      }
    } catch {
      /* corrupt: reseed */
    }
    db = seed();
    persist();
    return db;
  }

  return {
    query: (fn) => structuredClone(fn(load())),
    transact(fn) {
      const draft = structuredClone(load());
      const result = fn(draft);
      db = draft;
      persist();
      return structuredClone(result);
    },
    reset() {
      db = seed();
      persist();
      void blobs.clear();
    },
    setBlob: (k, dataUrl) => blobs.set(k, dataUrl),
    getBlob: (k) => blobs.get(k),
    deleteBlob: (k) => blobs.delete(k),
  };
}

/** App-wide singleton used by the mock API. */
export const mockStore: MockStore = createMockStore();
