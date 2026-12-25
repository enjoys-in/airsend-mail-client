/**
 * The rows the mail sidebar is drawn from, as stored in IndexedDB (db/index.ts), and the pure rules
 * for them: their order and the 2.9 upgrade of the folder table.
 *
 * No Dexie and no React here, so the rules run under the unit tests (mailbox-rows.test.ts).
 *
 * Order: rows are shown by their server id, ascending, the order the folders were created in
 * (Inbox, Sent, Drafts, ... then the user's folders). The folder API answers by title, and that
 * order is never used. Rows without an id (a folder created on this device, not saved yet) come
 * last, in the order they were added.
 */
// Relative: the unit tests run this file without the "@/" alias
import { MailLablesType, type MailBoxListAPIResponse } from "../types/MailBoxListResponse.interface"

export const normEmail = (email: string | null | undefined): string => (email ?? "").trim().toLowerCase()

// ─── Order ───

type WithId = { id?: number | string | null }

const idOf = (row: WithId): number => {
  if (row?.id === null || row?.id === undefined || row.id === "") return Number.POSITIVE_INFINITY
  const n = Number(row.id)
  return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY
}

/** By server id, ascending; rows without one after the rest. */
export function compareById(a: WithId, b: WithId): number {
  const x = idOf(a)
  const y = idOf(b)
  return x === y ? 0 : x < y ? -1 : 1
}

/** A copy sorted by id. The sort is stable, so rows without an id keep the order they had. */
export function sortById<T extends WithId>(rows: readonly T[] | null | undefined): T[] {
  return [...(rows ?? [])].sort(compareById)
}

// ─── The account's own folders: table `mailboxes` ───

/** A row of `mailboxes`: the folder API's row and the signed-in account it belongs to (lowercase). */
export type MailboxRow = MailBoxListAPIResponse & { account: string }

/** Key of the sync_meta row that named the one account whose folders the table held, before 2.9. */
export const LEGACY_MAILBOXES_OWNER_KEY = "mailboxes::owner"

/**
 * The 2.9 upgrade of one stored folder row: before it, the table held one account's folders (named
 * by LEGACY_MAILBOXES_OWNER_KEY) and the rows carried no account. Those rows are given that account;
 * rows nobody can be named for are dropped (null), and refilled by that account's next sync.
 */
export function ownedMailboxRow<T extends object>(row: T & { account?: string | null }, owner: string | null | undefined): (T & { account: string }) | null {
  const account = normEmail(row.account) || normEmail(owner)
  if (!account) return null
  return { ...row, account }
}

/** The folder API's rows → the rows stored for `account` (rows without an id can't be keyed and are skipped). */
export function toMailboxRows(account: string, rows: readonly MailBoxListAPIResponse[]): MailboxRow[] {
  const me = normEmail(account)
  return rows.filter((r) => r && r.id !== null && r.id !== undefined).map((r) => ({ ...r, account: me }))
}

/** Ids of `stored` the API no longer lists (folders deleted elsewhere): they leave the table. */
export function droppedIds(stored: readonly WithId[], next: readonly WithId[]): number[] {
  const keep = new Set(next.map((r) => Number(r.id)))
  return stored.map((r) => Number(r.id)).filter((id) => Number.isFinite(id) && !keep.has(id))
}

type Typed<K extends MailLablesType> = Omit<MailBoxListAPIResponse, "type"> & { type: K }

/** Stored rows → the three sidebar lists, each by id. */
export function splitMailboxRows(rows: readonly MailBoxListAPIResponse[]): {
  mailboxes: Typed<MailLablesType.MAILBOX>[]
  folders: Typed<MailLablesType.FOLDER>[]
  labels: Typed<MailLablesType.LABEL>[]
} {
  const sorted = sortById(rows)
  const of = <K extends MailLablesType>(type: K) => sorted.filter((r): r is MailBoxListAPIResponse & Typed<K> => r.type === type)
  return { mailboxes: of(MailLablesType.MAILBOX), folders: of(MailLablesType.FOLDER), labels: of(MailLablesType.LABEL) }
}

/** `next` (stored rows) and, after them, the rows of `current` that have no id: made on this device, not saved yet. */
export function withLocalRows<T extends WithId>(next: readonly T[], current: readonly T[] | null | undefined): T[] {
  const local = (current ?? []).filter((r) => r?.id === null || r?.id === undefined)
  return local.length > 0 ? [...next, ...local] : [...next]
}
