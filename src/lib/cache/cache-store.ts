import { apiCacheDb, approxSize, type ApiCacheEntry, type ApiCacheMeta } from "@/db/api-cache"

export type { ApiCacheEntry, ApiCacheMeta }

/**
 * Where cached API responses live: IndexedDB (`airsend-api-cache`) in the browser, memory on the
 * server and in tests. Every write keeps the `meta` row (size, last access) that eviction reads.
 * Storage failures (quota, private mode, a deleted database) never reach callers: the cache is
 * only an optimisation, the API stays the source of truth.
 */
export interface CacheStore {
  get(key: string): Promise<ApiCacheEntry | undefined>
  put(entry: ApiCacheEntry): Promise<void>
  /** Change some fields of an existing entry (no-op when missing). */
  update(key: string, changes: Partial<Omit<ApiCacheEntry, "key">>): Promise<void>
  /** Mark entries as just used (LRU). */
  touch(keys: string[], at: number): Promise<void>
  remove(keys: string[]): Promise<void>
  /** Keys starting with `prefix`. */
  keysWithPrefix(prefix: string): Promise<string[]>
  allMeta(): Promise<ApiCacheMeta[]>
  clear(): Promise<void>
}

function metaOf(entry: ApiCacheEntry, accessedAt: number): ApiCacheMeta {
  return { key: entry.key, ns: entry.ns, scope: entry.scope, size: entry.size, accessedAt, schemaVersion: entry.schemaVersion }
}

export function createMemoryStore(): CacheStore & { entries: Map<string, ApiCacheEntry>; meta: Map<string, ApiCacheMeta> } {
  const entries = new Map<string, ApiCacheEntry>()
  const meta = new Map<string, ApiCacheMeta>()
  return {
    entries,
    meta,
    async get(key) {
      return entries.get(key)
    },
    async put(entry) {
      entries.set(entry.key, entry)
      meta.set(entry.key, metaOf(entry, Date.now()))
    },
    async update(key, changes) {
      const e = entries.get(key)
      if (!e) return
      const next = { ...e, ...changes }
      entries.set(key, next)
      const m = meta.get(key)
      meta.set(key, metaOf(next, m?.accessedAt ?? Date.now()))
    },
    async touch(keys, at) {
      for (const k of keys) {
        const m = meta.get(k)
        if (m) meta.set(k, { ...m, accessedAt: at })
      }
    },
    async remove(keys) {
      for (const k of keys) {
        entries.delete(k)
        meta.delete(k)
      }
    },
    async keysWithPrefix(prefix) {
      return [...entries.keys()].filter((k) => k.startsWith(prefix))
    },
    async allMeta() {
      return [...meta.values()]
    },
    async clear() {
      entries.clear()
      meta.clear()
    },
  }
}

function createIdbStore(db: NonNullable<typeof apiCacheDb>): CacheStore {
  const quiet = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback)
  return {
    get: (key) => quiet(db.entries.get(key), undefined),
    put: (entry) =>
      quiet(
        db.transaction("rw", db.entries, db.meta, async () => {
          await db.entries.put(entry)
          await db.meta.put(metaOf(entry, Date.now()))
        }),
        undefined,
      ),
    update: (key, changes) =>
      quiet(
        db.transaction("rw", db.entries, db.meta, async () => {
          const n = await db.entries.update(key, changes)
          if (n && (changes.size !== undefined || changes.schemaVersion !== undefined)) {
            await db.meta.update(key, { ...(changes.size !== undefined ? { size: changes.size } : {}), ...(changes.schemaVersion !== undefined ? { schemaVersion: changes.schemaVersion } : {}) })
          }
        }),
        undefined,
      ),
    touch: (keys, at) => quiet(db.meta.where("key").anyOf(keys).modify({ accessedAt: at }).then(() => undefined), undefined),
    remove: (keys) =>
      quiet(
        db.transaction("rw", db.entries, db.meta, async () => {
          await db.entries.bulkDelete(keys)
          await db.meta.bulkDelete(keys)
        }),
        undefined,
      ),
    keysWithPrefix: (prefix) => quiet(db.entries.where("key").startsWith(prefix).primaryKeys(), [] as string[]),
    allMeta: () => quiet(db.meta.toArray(), [] as ApiCacheMeta[]),
    clear: () =>
      quiet(
        db.transaction("rw", db.entries, db.meta, async () => {
          await db.entries.clear()
          await db.meta.clear()
        }),
        undefined,
      ),
  }
}

let store: CacheStore | null = null

/** IndexedDB in the browser, memory elsewhere. */
export function cacheStore(): CacheStore {
  if (!store) store = apiCacheDb ? createIdbStore(apiCacheDb) : createMemoryStore()
  return store
}

/** Tests: swap the store. */
export function setCacheStoreForTests(next: CacheStore | null): void {
  store = next
}

export { approxSize }

/** cyrb53: small, fast, stable string hash (change detection, not security). */
export function hashString(input: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}
