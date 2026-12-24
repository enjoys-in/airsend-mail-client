// First: finishes a device wipe that a navigation cut short, before this store opens
import { pendingWipeResumed } from "./wipe-pending"
import { createDexieBackend, DEXIE_BODY_DB_NAME } from "./mail-body/dexie-backend"
import { removeSqliteBodyFiles } from "./mail-body/opfs-files"
import { selectBodyBackend } from "./mail-body/select-backend"
import { MAX_BODY_BYTES, type BodyBackend, type MailBodyEntry } from "./mail-body/types"

/**
 * The device copy of mail bodies, PGP ciphertext only (see lib/mail/load-raw-mail.ts): lookups go
 * memory LRU → this store → the API with If-None-Match. Decryption keys never come here: they stay
 * in memory (lib/mail/mail-keys.ts). Drafts are never stored.
 *
 * Stored in browser SQLite (sqlite-wasm on the opfs-sahpool VFS, in a dedicated worker:
 * mail-body/sqlite.worker.ts), table bodies(mailbox, message_id, chiper_text, key_version, rev,
 * size, cached_at, last_access) with an LRU index on (mailbox, last_access). Where that cannot
 * start (old Safari, Firefox private mode, a worker failure, the pool held by another tab) the
 * IndexedDB store `airsend-mailbody` is used instead, so mail always works. When SQLite runs, the
 * old IndexedDB copy is dropped (a cache; it refills from the API).
 *
 * Caps: 5,000 bodies per mailbox, 200 MB in all (least recently used go first), no body over
 * 10 MB, and nothing stored when the device is short of space.
 */
export type { MailBodyEntry }
export { MAX_BODY_BYTES }

/** Room left free on the device before a body is stored. */
const STORAGE_HEADROOM_BYTES = 50 * 1024 * 1024

const isBrowser = typeof window !== "undefined" && typeof indexedDB !== "undefined"

let backend: Promise<BodyBackend | null> | null = null

function deleteIndexedDbCopy(): Promise<void> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.deleteDatabase(DEXIE_BODY_DB_NAME)
      request.onsuccess = request.onerror = request.onblocked = () => resolve()
    } catch {
      resolve()
    }
  })
}

/** The store, chosen once per page (SQLite, else IndexedDB); null on the server. */
function store(): Promise<BodyBackend | null> {
  if (!isBrowser) return Promise.resolve(null)
  if (!backend) {
    backend = pendingWipeResumed.then(() =>
      selectBodyBackend({
        sqlite: () => import("./mail-body/sqlite-backend").then((m) => m.createSqliteBackend()),
        indexeddb: createDexieBackend,
        onSqlite: deleteIndexedDbCopy,
        onFallback: (reason) => console.info("[mail-body] using IndexedDB:", reason instanceof Error ? reason.message : reason),
      }),
    )
  }
  return backend
}

/** Which store is in use (diagnostics). */
export async function mailBodyStoreKind(): Promise<BodyBackend["kind"] | null> {
  return (await store())?.kind ?? null
}

let estimate: { at: number; free: number } | null = null
async function freeStorage(): Promise<number> {
  if (estimate && Date.now() - estimate.at < 30_000) return estimate.free
  try {
    const { quota, usage } = await navigator.storage.estimate()
    const free = quota !== undefined && usage !== undefined ? quota - usage : Infinity
    estimate = { at: Date.now(), free }
    return free
  } catch {
    return Infinity
  }
}

export async function getBody(mailbox: string, messageId: string): Promise<MailBodyEntry | undefined> {
  try {
    return (await (await store())?.get(mailbox, messageId)) ?? undefined
  } catch {
    return undefined
  }
}

export async function putBody(entry: Omit<MailBodyEntry, "size" | "cached_at" | "last_access">): Promise<void> {
  const size = entry.chiper_text.length
  if (size > MAX_BODY_BYTES) return
  if ((await freeStorage()) < size + STORAGE_HEADROOM_BYTES) return
  const now = Date.now()
  try {
    await (await store())?.put({ ...entry, size, cached_at: now, last_access: now })
  } catch {
    // quota or a closed store: the body is simply not cached
  }
}

export async function deleteBodies(mailbox: string, messageIds: string[]): Promise<void> {
  if (messageIds.length === 0) return
  await (await store())?.deleteIds(mailbox, messageIds).catch(() => {})
}

export async function deleteMailboxBodies(mailbox: string): Promise<void> {
  await (await store())?.deleteMailbox(mailbox).catch(() => {})
}

/** Drop the bodies of every mailbox not in `keep` (e.g. a shared mailbox whose access was removed). */
export async function pruneMailboxBodies(keep: string[]): Promise<string[]> {
  try {
    return (await (await store())?.prune(keep)) ?? []
  } catch {
    return []
  }
}

/** Delete every stored body (the device wipe): SQLite files and the IndexedDB copy. Rejects when that fails. */
export async function wipeMailBodies(): Promise<void> {
  if (!isBrowser) return
  const active = backend ? await backend : null
  if (active) await active.wipe()
  await deleteIndexedDbCopy()
  if (active?.kind !== "sqlite" && !(await removeSqliteBodyFiles())) throw new Error("mail body files are still in use")
}
