/**
 * The full "clear this device" wipe, which a page navigation may cut short.
 *
 * A normal sign-out (or an expired session) keeps every local cache: the user gets their data back
 * on signing in again, and caches are scoped per account so another sign-in never sees it. The
 * wipe runs only on security events (account revoked or banned) and on "Sign out and clear data
 * on this device".
 *
 * The flag is set before the wipe starts and cleared once every database is gone; when a page
 * starts with the flag still set, the databases are deleted before anything opens them (IndexedDB
 * serves an open request only after a pending delete of the same database), then the flag is cleared.
 * Keys and decrypted mails live in memory only, so a new page starts without them anyway.
 */
import { removeSqliteBodyFiles } from "./mail-body/opfs-files"
import { removeUploadStaging } from "../lib/upload/queue/staging-dir"

export const WIPE_PENDING_KEY = "airsend:wipe-pending"
/** The `airsend` mail database, the `airsend-mailbody` ciphertext cache and the API cache. */
export const USER_MAIL_DATABASES = ["airsend", "airsend-mailbody", "airsend-api-cache"] as const
/** Per-account databases of the other apps (workspace, tasks, files). */
export const USER_DATABASE_PREFIXES = ["airsend-workspace:", "airsend-files-"] as const

/**
 * An earlier version kept the bytes of recently opened files on the device: a Cache Storage cache and its IndexedDB
 * index. Files now keeps metadata only (folder lists, storage settings); the names stay so every page start deletes
 * what that version left behind (legacyFileCopiesPurged), and so does every wipe.
 */
export const LEGACY_FILE_COPIES_CACHE = "airsend-files-blobs"
export const LEGACY_FILE_COPIES_DATABASE = "airsend-files-blob-index"

export function markWipePending(): void {
  try {
    localStorage.setItem(WIPE_PENDING_KEY, String(Date.now()))
  } catch {
    // storage unavailable: nothing to resume from
  }
}

export function clearWipePending(): void {
  try {
    localStorage.removeItem(WIPE_PENDING_KEY)
  } catch {
    // storage unavailable
  }
}

function isWipePending(): boolean {
  try {
    return !!localStorage.getItem(WIPE_PENDING_KEY)
  } catch {
    return false
  }
}

/** True for the databases the wipe deletes. */
export function isUserDatabase(name: string): boolean {
  return (USER_MAIL_DATABASES as readonly string[]).includes(name) || USER_DATABASE_PREFIXES.some((p) => name.startsWith(p))
}

/** This device's user databases: the exact names, plus prefixed ones where the browser can list them. */
async function userDatabaseNames(): Promise<string[]> {
  const names = new Set<string>([...USER_MAIL_DATABASES, LEGACY_FILE_COPIES_DATABASE])
  try {
    const listed = typeof indexedDB.databases === "function" ? await indexedDB.databases() : []
    for (const { name } of listed) if (name && isUserDatabase(name)) names.add(name)
  } catch {
    // listing unsupported: the exact names still go
  }
  return [...names]
}

function deleteDatabase(name: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.deleteDatabase(name)
      request.onsuccess = () => resolve(true)
      request.onerror = () => resolve(false)
      // Another tab still has it open: the delete completes once that tab lets go (Dexie closes on versionchange)
    } catch {
      resolve(false)
    }
  })
}

/** Delete every user database except `skip` (deleted by their owners); true when all of them are gone. */
export async function deleteUserDatabases(skip: readonly string[] = []): Promise<boolean> {
  if (typeof indexedDB === "undefined") return true
  const names = (await userDatabaseNames()).filter((n) => !skip.includes(n))
  return (await Promise.all(names.map(deleteDatabase))).every(Boolean)
}

/** Cache Storage caches holding user data: only the legacy copies of opened files. */
export const USER_CACHES = [LEGACY_FILE_COPIES_CACHE] as const

/** Delete the user data kept in Cache Storage; true when it is gone (or there is no Cache API). */
export async function deleteUserCaches(): Promise<boolean> {
  if (typeof caches === "undefined") return true
  try {
    await Promise.all(USER_CACHES.map((name) => caches.delete(name)))
    return true
  } catch {
    return false
  }
}

/** The support chat's conversations, one localStorage key per account (components/support/support-storage.ts). */
export const SUPPORT_CHAT_STORAGE_PREFIX = "airsend-support:"
/** Web Storage keys holding user content: the support chat's conversations, and its unsent form drafts
 *  (the chat plugin keeps those in sessionStorage). */
export const USER_STORAGE_PREFIXES = {
  local: [SUPPORT_CHAT_STORAGE_PREFIX],
  session: ["chatbot_form_draft:"],
} as const

function removeKeys(storage: Storage, prefixes: readonly string[]): void {
  const keys: string[] = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key && prefixes.some((p) => key.startsWith(p))) keys.push(key)
  }
  for (const key of keys) storage.removeItem(key)
}

/** Delete the user content kept in Web Storage; true when it is gone (or there is no storage). */
export function deleteUserStorage(): boolean {
  try {
    if (typeof localStorage !== "undefined") removeKeys(localStorage, USER_STORAGE_PREFIXES.local)
    if (typeof sessionStorage !== "undefined") removeKeys(sessionStorage, USER_STORAGE_PREFIXES.session)
    return true
  } catch {
    return false
  }
}

/**
 * Also the mail bodies' SQLite files and the staged copies of unfinished uploads (OPFS), the legacy copies of opened
 * files (Cache Storage) and the support chat's history (Web Storage), which are not IndexedDB. The upload queue itself
 * is `airsend-files-uploads` (an "airsend-files-" database).
 */
export async function deleteUserData(skip: readonly string[] = []): Promise<boolean> {
  const stored = deleteUserStorage()
  const [dbs, files, staged, cached] = await Promise.all([
    deleteUserDatabases(skip),
    removeSqliteBodyFiles(),
    removeUploadStaging(),
    deleteUserCaches(),
  ])
  return dbs && files && staged && cached && stored
}

function resumePendingWipe(): Promise<void> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined" || !isWipePending()) return Promise.resolve()
  // On failure the flag stays, and the next page start tries again
  return deleteUserData().then(
    (ok) => {
      if (ok) clearWipePending()
    },
    () => undefined,
  )
}

/**
 * Runs once, when the first module that opens one of these stores is loaded. The body store
 * waits for it before starting its worker (which would hold the files).
 */
export const pendingWipeResumed: Promise<void> = resumePendingWipe()

/** The legacy copies of opened files (cache and index) go, quietly; nothing waits for it. */
function purgeLegacyFileCopies(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve()
  return Promise.allSettled([
    deleteUserCaches(),
    typeof indexedDB === "undefined" ? Promise.resolve(true) : deleteDatabase(LEGACY_FILE_COPIES_DATABASE),
  ]).then(() => undefined)
}

/** Runs once per page start, with this module (loaded on every page through lib/auth-sync). */
export const legacyFileCopiesPurged: Promise<void> = purgeLegacyFileCopies()
