// ============================================================================
// Recently opened files, kept on this device so opening them again is instant (Files downloads, workspace attachments
// and their image previews).
//
// - Bytes: Cache Storage (`airsend-files-blobs`), one entry per file under a synthetic local URL built from the scope
//   and the file id. Never a presigned / signed URL, a token or a share secret: only the bytes, under the file id.
// - Index: IndexedDB (`airsend-files-blob-index`): scope, file id, size, mime, name, version (the file's modifiedTime /
//   etag when known), last used. Drives staleness (another version = drop) and eviction.
// - Scope: the signed-in AirSend account plus what the id is unique within (workspace, or one storage account in Files),
//   so another account on this browser never gets these bytes.
// - Limits: BLOB_CACHE_MAX_BYTES in all, least recently used evicted first; files above BLOB_CACHE_MAX_ENTRY_BYTES are
//   not cached.
// - Deletes drop the entry (Files delete, workspace message / file delete, a 404 on download). "Clear data on this
//   device" deletes both stores (db/wipe-pending.ts).
// Best effort throughout: any storage failure (private mode, quota, no Cache API) just means no cache.
// ============================================================================

import Dexie, { type Table } from "dexie"
import { BLOB_CACHE_NAME, BLOB_INDEX_DB } from "./names"
import { BLOB_CACHE_MAX_BYTES, isCacheableSize, pickEvictions } from "./lru"

export { BLOB_CACHE_NAME, BLOB_INDEX_DB } from "./names"

interface BlobEntry {
  /** `${scope}|${id}` */
  key: string
  scope: string
  id: string
  size: number
  mime: string
  name?: string
  version?: string
  lastUsed: number
  storedAt: number
}

class BlobIndexDB extends Dexie {
  entries!: Table<BlobEntry, string>
  constructor() {
    super(BLOB_INDEX_DB)
    this.version(1).stores({ entries: "key, scope, id, lastUsed" })
  }
}

let db: BlobIndexDB | null = null
const available = () => typeof indexedDB !== "undefined" && typeof caches !== "undefined" && typeof location !== "undefined"

function index(): BlobIndexDB | null {
  if (!available()) return null
  db ??= new BlobIndexDB()
  return db
}

const keyOf = (scope: string, id: string) => `${scope}|${id}`
/** The Cache Storage key: local and never fetched (the service worker has no route for it). */
const requestOf = (key: string) => `${location.origin}/__airsend-blob-cache/${encodeURIComponent(key)}`

/** Writes and evictions run one at a time, so the size accounting never races. */
let queue: Promise<unknown> = Promise.resolve()
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job)
  queue = run.catch(() => undefined)
  return run
}

const TOUCH_EVERY_MS = 60_000

export interface CachedBlob {
  blob: Blob
  name?: string
  mime: string
}

/**
 * The stored bytes of a file, or null. `version`, when known, must match the stored one: a file changed since (other
 * modifiedTime / etag) is dropped and fetched again.
 */
export async function getCachedBlob(scope: string, id: string, version?: string | null): Promise<CachedBlob | null> {
  const idx = index()
  if (!idx || !scope || !id) return null
  const key = keyOf(scope, id)
  try {
    const entry = await idx.entries.get(key)
    if (!entry) return null
    if (version && entry.version && entry.version !== version) {
      await dropCachedBlob(scope, id)
      return null
    }
    const res = await (await caches.open(BLOB_CACHE_NAME)).match(requestOf(key))
    if (!res) {
      await idx.entries.delete(key) // evicted by the browser
      return null
    }
    const blob = await res.blob()
    if (Date.now() - entry.lastUsed > TOUCH_EVERY_MS) void idx.entries.update(key, { lastUsed: Date.now() }).catch(() => undefined)
    return { blob: entry.mime && blob.type !== entry.mime ? blob.slice(0, blob.size, entry.mime) : blob, name: entry.name, mime: entry.mime }
  } catch {
    return null
  }
}

/** Keep a file's bytes (skipped above the size cap), then evict the least recently used beyond the total. */
export function putCachedBlob(
  scope: string,
  id: string,
  blob: Blob,
  meta: { name?: string; mime?: string; version?: string | null } = {},
): Promise<void> {
  const idx = index()
  if (!idx || !scope || !id || !isCacheableSize(blob.size)) return Promise.resolve()
  const key = keyOf(scope, id)
  const mime = meta.mime || blob.type || "application/octet-stream"
  return serial(async () => {
    try {
      const cache = await caches.open(BLOB_CACHE_NAME)
      await cache.put(requestOf(key), new Response(blob, { headers: { "Content-Type": mime, "Content-Length": String(blob.size) } }))
      const now = Date.now()
      await idx.entries.put({ key, scope, id, size: blob.size, mime, name: meta.name, version: meta.version ?? undefined, lastUsed: now, storedAt: now })
      const all = await idx.entries.toArray()
      const evict = pickEvictions(all, BLOB_CACHE_MAX_BYTES, key)
      if (evict.length) {
        await Promise.all(evict.map((k) => cache.delete(requestOf(k))))
        await idx.entries.bulkDelete(evict)
      }
    } catch {
      // Quota or storage failure: drop what may be half written.
      await removeKeys([key]).catch(() => undefined)
    }
  })
}

async function removeKeys(keys: string[]): Promise<void> {
  const idx = index()
  if (!idx || !keys.length) return
  const cache = await caches.open(BLOB_CACHE_NAME)
  await Promise.all(keys.map((k) => cache.delete(requestOf(k))))
  await idx.entries.bulkDelete(keys)
}

/** Forget a file (deleted, or gone on the server). */
export function dropCachedBlob(scope: string, id: string): Promise<void> {
  if (!index() || !scope || !id) return Promise.resolve()
  return serial(() => removeKeys([keyOf(scope, id)])).catch(() => undefined)
}

/** Forget a file id in every scope of a prefix (e.g. every storage account of this user), when the scope isn't known. */
export function dropCachedBlobById(id: string, scopePrefix: string): Promise<void> {
  const idx = index()
  if (!idx || !id) return Promise.resolve()
  return serial(async () => {
    const keys = (await idx.entries.where("id").equals(id).toArray()).filter((e) => e.scope.startsWith(scopePrefix)).map((e) => e.key)
    await removeKeys(keys)
  }).catch(() => undefined)
}

/** Forget every file of the scopes starting with `scopePrefix` (e.g. one account's organization after access is taken away). */
export function dropCachedBlobScope(scopePrefix: string): Promise<void> {
  const idx = index()
  if (!idx || !scopePrefix) return Promise.resolve()
  return serial(async () => {
    const keys = (await idx.entries.where("scope").startsWith(scopePrefix).toArray()).map((e) => e.key)
    await removeKeys(keys)
  }).catch(() => undefined)
}

/** Delete every cached file on this device (both stores). */
export async function clearBlobCache(): Promise<void> {
  try {
    db?.close()
    db = null
    await Promise.allSettled([
      typeof caches !== "undefined" ? caches.delete(BLOB_CACHE_NAME) : Promise.resolve(true),
      typeof indexedDB !== "undefined" ? Dexie.delete(BLOB_INDEX_DB) : Promise.resolve(),
    ])
  } catch {
    // best effort
  }
}
