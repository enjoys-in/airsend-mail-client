import { MAX_PER_MAILBOX, MAX_TOTAL_BYTES, type MailBodyEntry } from "./types"

/** What the handlers need from an sqlite-wasm oo1 database (OPFS in the worker, memory in tests). */
export interface SqlDb {
  exec(sql: string, opts?: { bind?: (string | number | null)[] }): unknown
  selectObject(sql: string, bind?: (string | number | null)[]): Record<string, unknown> | undefined
  selectValues(sql: string, bind?: (string | number | null)[]): unknown[]
  selectValue(sql: string, bind?: (string | number | null)[]): unknown
  transaction<T>(callback: (db: SqlDb) => T): T
}

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS bodies (
  mailbox TEXT NOT NULL,
  message_id TEXT NOT NULL,
  chiper_text TEXT NOT NULL,
  key_version TEXT NOT NULL,
  rev TEXT NOT NULL,
  size INTEGER NOT NULL,
  cached_at INTEGER NOT NULL,
  last_access INTEGER NOT NULL,
  PRIMARY KEY (mailbox, message_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS bodies_lru ON bodies (mailbox, last_access);
CREATE INDEX IF NOT EXISTS bodies_access ON bodies (last_access);
`

export function migrate(db: SqlDb): void {
  db.exec("PRAGMA journal_mode = TRUNCATE;")
  db.exec(SCHEMA)
}

function toEntry(row: Record<string, unknown>): MailBodyEntry {
  return {
    mailbox: String(row.mailbox),
    message_id: String(row.message_id),
    chiper_text: String(row.chiper_text),
    key_version: String(row.key_version),
    rev: String(row.rev),
    size: Number(row.size),
    cached_at: Number(row.cached_at),
    last_access: Number(row.last_access),
  }
}

/** The worker's operations on the `bodies` table (protocol.ts names them). */
export function bodyHandlers(db: SqlDb, now: () => number = Date.now) {
  return {
    get({ mailbox, messageId }: { mailbox: string; messageId: string }): MailBodyEntry | null {
      const row = db.selectObject("SELECT * FROM bodies WHERE mailbox = ? AND message_id = ?", [mailbox, messageId])
      if (!row) return null
      db.exec("UPDATE bodies SET last_access = ? WHERE mailbox = ? AND message_id = ?", { bind: [now(), mailbox, messageId] })
      return toEntry(row)
    },
    put({ entry }: { entry: MailBodyEntry }): void {
      db.exec(
        `INSERT INTO bodies (mailbox, message_id, chiper_text, key_version, rev, size, cached_at, last_access)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (mailbox, message_id) DO UPDATE SET chiper_text = excluded.chiper_text, key_version = excluded.key_version,
           rev = excluded.rev, size = excluded.size, cached_at = excluded.cached_at, last_access = excluded.last_access`,
        { bind: [entry.mailbox, entry.message_id, entry.chiper_text, entry.key_version, String(entry.rev), entry.size, entry.cached_at, entry.last_access] },
      )
    },
    deleteIds({ mailbox, messageIds }: { mailbox: string; messageIds: string[] }): void {
      if (!messageIds.length) return
      db.transaction((tx) => {
        for (const id of messageIds) tx.exec("DELETE FROM bodies WHERE mailbox = ? AND message_id = ?", { bind: [mailbox, id] })
      })
    },
    deleteMailbox({ mailbox }: { mailbox: string }): void {
      db.exec("DELETE FROM bodies WHERE mailbox = ?", { bind: [mailbox] })
    },
    prune({ keep }: { keep: string[] }): string[] {
      const allowed = new Set(keep.filter(Boolean).map((m) => m.toLowerCase()))
      if (allowed.size === 0) return []
      const mailboxes = db.selectValues("SELECT DISTINCT mailbox FROM bodies").map(String)
      const gone = mailboxes.filter((m) => !allowed.has(m))
      for (const mailbox of gone) db.exec("DELETE FROM bodies WHERE mailbox = ?", { bind: [mailbox] })
      return gone
    },
    /** Least recently used first: at most MAX_PER_MAILBOX per mailbox, MAX_TOTAL_BYTES in all. */
    evict(mailboxes: string[], limits = { perMailbox: MAX_PER_MAILBOX, totalBytes: MAX_TOTAL_BYTES }): void {
      db.transaction((tx) => {
        for (const mailbox of mailboxes) {
          tx.exec(
            `DELETE FROM bodies WHERE mailbox = ? AND message_id IN (
               SELECT message_id FROM bodies WHERE mailbox = ? ORDER BY last_access DESC LIMIT -1 OFFSET ?)`,
            { bind: [mailbox, mailbox, limits.perMailbox] },
          )
        }
        const total = Number(tx.selectValue("SELECT COALESCE(SUM(size), 0) FROM bodies") ?? 0)
        if (total <= limits.totalBytes) return
        // Keep the newest rows whose running total fits
        tx.exec(
          `DELETE FROM bodies WHERE (mailbox, message_id) IN (
             SELECT mailbox, message_id FROM (
               SELECT mailbox, message_id, SUM(size) OVER (ORDER BY last_access DESC, mailbox, message_id) AS running FROM bodies
             ) WHERE running > ?)`,
          { bind: [limits.totalBytes] },
        )
      })
    },
    clear(): void {
      db.exec("DELETE FROM bodies")
    },
  }
}
