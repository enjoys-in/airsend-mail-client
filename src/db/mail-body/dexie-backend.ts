import Dexie, { type Table } from "dexie"
import { MAX_PER_MAILBOX, MAX_TOTAL_BYTES, type BodyBackend, type MailBodyEntry } from "./types"

/** The IndexedDB store, used where browser SQLite (OPFS) is unavailable. */
export const DEXIE_BODY_DB_NAME = "airsend-mailbody"

class MailBodyDatabase extends Dexie {
  bodies!: Table<MailBodyEntry, [string, string]>

  constructor() {
    super(DEXIE_BODY_DB_NAME)
    this.version(1).stores({ bodies: "[mailbox+message_id], mailbox, last_access, [mailbox+last_access]" })
  }
}

export function createDexieBackend(): BodyBackend {
  const db = new MailBodyDatabase()
  const pendingMailboxes = new Set<string>()
  let evictionTimer: ReturnType<typeof setTimeout> | null = null

  async function evict(mailboxes: string[]): Promise<void> {
    try {
      for (const mailbox of mailboxes) {
        const range = db.bodies.where("[mailbox+last_access]").between([mailbox, Dexie.minKey], [mailbox, Dexie.maxKey])
        const extra = (await range.count()) - MAX_PER_MAILBOX
        if (extra > 0) await db.bodies.bulkDelete(await range.limit(extra).primaryKeys())
      }
      let total = 0
      const over: [string, string][] = []
      await db.bodies.orderBy("last_access").reverse().each((entry) => {
        total += entry.size
        if (total > MAX_TOTAL_BYTES) over.push([entry.mailbox, entry.message_id])
      })
      if (over.length > 0) await db.bodies.bulkDelete(over)
    } catch {
      // eviction is best effort
    }
  }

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

  return {
    kind: "indexeddb",
    async get(mailbox, messageId) {
      const entry = await db.bodies.get([mailbox, messageId])
      if (entry) void db.bodies.update([mailbox, messageId], { last_access: Date.now() }).catch(() => {})
      return entry
    },
    async put(entry) {
      await db.bodies.put(entry)
      scheduleEviction(entry.mailbox)
    },
    async deleteIds(mailbox, messageIds) {
      await db.bodies.bulkDelete(messageIds.map((id) => [mailbox, id] as [string, string]))
    },
    async deleteMailbox(mailbox) {
      await db.bodies.where("mailbox").equals(mailbox).delete()
    },
    async prune(keep) {
      const allowed = new Set(keep.filter(Boolean).map((m) => m.toLowerCase()))
      if (allowed.size === 0) return []
      const mailboxes = (await db.bodies.orderBy("mailbox").uniqueKeys()) as string[]
      const gone = mailboxes.filter((m) => !allowed.has(m))
      for (const mailbox of gone) await db.bodies.where("mailbox").equals(mailbox).delete()
      return gone
    },
    async wipe() {
      await db.delete({ disableAutoOpen: false })
    },
  }
}
