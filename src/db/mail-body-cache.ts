// First: finishes a sign-out wipe that a navigation cut short, before this database opens
import "./wipe-pending"
import Dexie, { type Table } from "dexie"

/**
 * IndexedDB copy of mail bodies, PGP ciphertext only (see lib/mail/load-raw-mail.ts).
 * Decryption keys never come here: they stay in memory (lib/mail/mail-keys.ts). Drafts are never stored.
 * A database of its own so the mail database's schema/versions are never touched.
 */
export interface MailBodyEntry {
  /** The mailbox the copy belongs to (own or shared), lowercase. */
  mailbox: string
  message_id: string
  /** Armored PGP message, as get-encoded-mail returns it. */
  chiper_text: string
  /** Version of the mailbox key it was encrypted for. */
  key_version: string
  rev: string | number
  /** chiper_text length (bytes, armored text is ASCII). */
  size: number
  cached_at: number
  last_access: number
}

class MailBodyDatabase extends Dexie {
  bodies!: Table<MailBodyEntry, [string, string]>

  constructor() {
    super("airsend-mailbody")
    this.version(1).stores({ bodies: "[mailbox+message_id], mailbox, last_access, [mailbox+last_access]" })
  }
}

const isBrowser = typeof window !== "undefined" && typeof indexedDB !== "undefined"

/** Null on the server (SSR) and where IndexedDB is unavailable; every caller handles that. */
export const mailBodyDb: MailBodyDatabase | null = isBrowser ? new MailBodyDatabase() : null

/** Bodies over this size are not stored. */
export const MAX_BODY_BYTES = 10 * 1024 * 1024
/** Total size kept across all mailboxes. */
const MAX_TOTAL_BYTES = 200 * 1024 * 1024
/** Bodies kept per mailbox. */
const MAX_PER_MAILBOX = 5000
/** Room left free on the device before a body is stored. */
const STORAGE_HEADROOM_BYTES = 50 * 1024 * 1024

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
  if (!mailBodyDb) return undefined
  try {
    const entry = await mailBodyDb.bodies.get([mailbox, messageId])
    if (entry) void mailBodyDb.bodies.update([mailbox, messageId], { last_access: Date.now() }).catch(() => {})
    return entry
  } catch {
    return undefined
  }
}

export async function putBody(entry: Omit<MailBodyEntry, "size" | "cached_at" | "last_access">): Promise<void> {
  if (!mailBodyDb) return
  const size = entry.chiper_text.length
  if (size > MAX_BODY_BYTES) return
  if ((await freeStorage()) < size + STORAGE_HEADROOM_BYTES) return
  const now = Date.now()
  try {
    await mailBodyDb.bodies.put({ ...entry, size, cached_at: now, last_access: now })
    scheduleEviction(entry.mailbox)
  } catch {
    // quota or a closed database: the body is simply not cached
  }
}

export async function deleteBodies(mailbox: string, messageIds: string[]): Promise<void> {
  if (!mailBodyDb || messageIds.length === 0) return
  await mailBodyDb.bodies.bulkDelete(messageIds.map((id) => [mailbox, id] as [string, string])).catch(() => {})
}

export async function deleteMailboxBodies(mailbox: string): Promise<void> {
  if (!mailBodyDb) return
  await mailBodyDb.bodies.where("mailbox").equals(mailbox).delete().catch(() => {})
}

/** Drop the bodies of every mailbox not in `keep` (e.g. a shared mailbox whose access was removed). */
export async function pruneMailboxBodies(keep: string[]): Promise<string[]> {
  if (!mailBodyDb) return []
  const allowed = new Set(keep.filter(Boolean).map((m) => m.toLowerCase()))
  if (allowed.size === 0) return []
  try {
    const mailboxes = (await mailBodyDb.bodies.orderBy("mailbox").uniqueKeys()) as string[]
    const gone = mailboxes.filter((m) => !allowed.has(m))
    for (const mailbox of gone) await deleteMailboxBodies(mailbox)
    return gone
  } catch {
    return []
  }
}

/** Delete the whole database (logout). Later use reopens it empty. Rejects when the delete fails. */
export async function wipeMailBodies(): Promise<void> {
  if (!mailBodyDb) return
  await mailBodyDb.delete({ disableAutoOpen: false })
}

// ─── Eviction (least recently used first) ───

const pendingMailboxes = new Set<string>()
let evictionTimer: ReturnType<typeof setTimeout> | null = null

function scheduleEviction(mailbox: string) {
  pendingMailboxes.add(mailbox)
  if (evictionTimer) return
  evictionTimer = setTimeout(() => {
    evictionTimer = null
    const mailboxes = [...pendingMailboxes]
    pendingMailboxes.clear()
    void evict(mailboxes)
  }, 2000)
}

async function evict(mailboxes: string[]): Promise<void> {
  if (!mailBodyDb) return
  try {
    for (const mailbox of mailboxes) {
      const range = mailBodyDb.bodies.where("[mailbox+last_access]").between([mailbox, Dexie.minKey], [mailbox, Dexie.maxKey])
      const extra = (await range.count()) - MAX_PER_MAILBOX
      if (extra > 0) {
        const oldest = await range.limit(extra).primaryKeys()
        await mailBodyDb.bodies.bulkDelete(oldest)
      }
    }

    let total = 0
    const over: [string, string][] = []
    await mailBodyDb.bodies.orderBy("last_access").reverse().each((entry) => {
      total += entry.size
      if (total > MAX_TOTAL_BYTES) over.push([entry.mailbox, entry.message_id])
    })
    if (over.length > 0) await mailBodyDb.bodies.bulkDelete(over)
  } catch {
    // eviction is best effort
  }
}
