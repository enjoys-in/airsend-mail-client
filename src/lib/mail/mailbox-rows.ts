/**
 * The rows the mail sidebar is drawn from, as stored in IndexedDB (db/index.ts), and the pure rules
 * for them: their order, the 2.9 upgrade of the folder table, and what a shared-mailbox sync keeps.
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
import { withoutAliasFolders } from "./mailbox-aliases"
import type { SharedMailboxFolder, SharedMailboxItem, SharedMailboxRole } from "@/store/mails"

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

/**
 * Stored rows → the three sidebar lists, each by id. A folder named like a system mailbox ("Trash" next to
 * Deleted, "Junk" next to Spam) is not listed: it is that mailbox (lib/mail/mailbox-aliases). The rows stay
 * stored as the API sent them.
 */
export function splitMailboxRows(rows: readonly MailBoxListAPIResponse[]): {
  mailboxes: Typed<MailLablesType.MAILBOX>[]
  folders: Typed<MailLablesType.FOLDER>[]
  labels: Typed<MailLablesType.LABEL>[]
} {
  const sorted = withoutAliasFolders(sortById(rows))
  const of = <K extends MailLablesType>(type: K) => sorted.filter((r): r is MailBoxListAPIResponse & Typed<K> => r.type === type)
  return { mailboxes: of(MailLablesType.MAILBOX), folders: of(MailLablesType.FOLDER), labels: of(MailLablesType.LABEL) }
}

/** `next` (stored rows) and, after them, the rows of `current` that have no id: made on this device, not saved yet. */
export function withLocalRows<T extends WithId>(next: readonly T[], current: readonly T[] | null | undefined): T[] {
  const local = (current ?? []).filter((r) => r?.id === null || r?.id === undefined)
  return local.length > 0 ? [...next, ...local] : [...next]
}

// ─── Did a folder change on the server? ───

type Counts = { total_count?: number | string | null; unread_count?: number | string | null }

/** True when both have the same total and unread. An unknown side (never stored) is never the same. */
export function sameCounts(a: Counts | null | undefined, b: Counts | null | undefined): boolean {
  if (!a || !b) return false
  return (Number(a.total_count) || 0) === (Number(b.total_count) || 0) && (Number(a.unread_count) || 0) === (Number(b.unread_count) || 0)
}

/** Paths of the folders in `after` whose counts are not the ones in `before` (compared by path, any case). */
export function changedFolders(before: readonly (Counts & { path: string })[], after: readonly (Counts & { path: string })[]): string[] {
  const old = new Map(before.map((f) => [(f.path ?? "").toLowerCase(), f]))
  return after.filter((f) => f.path && !sameCounts(old.get(f.path.toLowerCase()), f)).map((f) => f.path)
}

// ─── Shared mailboxes: tables `shared_mailboxes` and `shared_mailbox_folders` ───

/** A mailbox shared with a signed-in account. Key [viewer+email]. Metadata only, never a token. */
export interface SharedMailboxRow {
  /** The signed-in account it is shared with (lowercase). */
  viewer: string
  /** The shared mailbox's address (lowercase). */
  email: string
  /** The share's id on the server. */
  share_id: string
  /** Display name. */
  name: string
  /** Account type of the mailbox ("shared", "user", ...). */
  type: string
  domain_name: string
  /** What the viewer may do: read, manage or send_as. */
  role: SharedMailboxRole
  /** The whole mailbox, or only `folder_ids`. */
  scope_type: "mailbox" | "folders"
  folder_ids: number[] | null
  /** Who shared it: the address that granted the share (the owner, an admin or the inviter), when the API says. */
  shared_by: string | null
  /** That address's display name, when it has one. */
  shared_by_name?: string | null
  /** Place in the API's answer (shares oldest first): the sidebar's stable order. */
  position: number
  /** When this row was written by a sync (ms). */
  synced_at: number
}

/** A folder of a shared mailbox, the main folder row's shape plus its place. Key [viewer+mailbox+id]. */
export interface SharedMailboxFolderRow extends SharedMailboxFolder {
  viewer: string
  /** The shared mailbox's address (lowercase). */
  mailbox: string
  read_count: number
}

export type SharedFolderKey = [viewer: string, mailbox: string, id: number]

const ROLES: readonly SharedMailboxRole[] = ["read", "manage", "send_as"]
const roleOf = (role: unknown): SharedMailboxRole => (ROLES.includes(role as SharedMailboxRole) ? (role as SharedMailboxRole) : "read")
const str = (v: unknown): string => (typeof v === "string" ? v : v === null || v === undefined ? "" : String(v))
const num = (v: unknown): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** One shared mailbox as the API lists it (GET /api/v1/shared-mailboxes). Unknown fields are not kept. */
export type SharedMailboxApiItem = Partial<Omit<SharedMailboxItem, "folders">> & {
  folders?: Partial<SharedMailboxFolder>[] | null
  shared_by?: string | null
  shared_by_name?: string | null
  created_by?: string | null
}

/** The API's list → the rows stored for `viewer`. The first entry of a mailbox listed twice wins. */
export function toSharedRows(
  viewer: string,
  list: readonly SharedMailboxApiItem[],
  now: number,
): { mailboxes: SharedMailboxRow[]; folders: SharedMailboxFolderRow[] } {
  const me = normEmail(viewer)
  const mailboxes: SharedMailboxRow[] = []
  const folders: SharedMailboxFolderRow[] = []
  const seen = new Set<string>()
  for (const item of list ?? []) {
    const email = normEmail(item?.owner_email)
    if (!email || seen.has(email)) continue
    seen.add(email)
    mailboxes.push({
      viewer: me,
      email,
      share_id: str(item.id),
      name: str(item.name),
      type: str(item.type),
      domain_name: str(item.domain_name),
      role: roleOf(item.role),
      scope_type: item.scope_type === "folders" ? "folders" : "mailbox",
      folder_ids: Array.isArray(item.folder_ids) ? item.folder_ids.map(Number).filter(Number.isFinite) : null,
      shared_by: normEmail(item.shared_by ?? item.created_by) || null,
      shared_by_name: str(item.shared_by_name).trim() || null,
      position: mailboxes.length,
      synced_at: now,
    })
    for (const f of item.folders ?? []) {
      const id = Number(f?.id)
      if (!Number.isFinite(id)) continue
      const total = num(f.total_count)
      const unread = num(f.unread_count)
      folders.push({
        viewer: me,
        mailbox: email,
        id,
        email: normEmail(f.email) || email,
        path: str(f.path),
        title: str(f.title) || str(f.path),
        type: str(f.type),
        color: f.color ?? null,
        special_use: f.special_use ?? null,
        is_system: Boolean(f.is_system),
        ...(f.parent_id !== null && f.parent_id !== undefined && Number.isFinite(Number(f.parent_id)) && { parent_id: Number(f.parent_id) }),
        total_count: total,
        unread_count: unread,
        read_count: Math.max(0, total - unread),
      })
    }
  }
  return { mailboxes, folders }
}

/**
 * What a sync removes for `viewer`: the mailboxes no longer shared with it (with all their folder
 * rows), and the folders a still-shared mailbox no longer lists (deleted, or out of the share's scope).
 */
export function sharedRowsToDrop(
  stored: { mailboxes: readonly Pick<SharedMailboxRow, "email">[]; folders: readonly Pick<SharedMailboxFolderRow, "mailbox" | "id">[] },
  next: { mailboxes: readonly Pick<SharedMailboxRow, "email">[]; folders: readonly Pick<SharedMailboxFolderRow, "mailbox" | "id">[] },
  viewer: string,
): { mailboxes: string[]; folders: SharedFolderKey[] } {
  const me = normEmail(viewer)
  const still = new Set(next.mailboxes.map((m) => normEmail(m.email)))
  const nextFolders = new Set(next.folders.map((f) => `${normEmail(f.mailbox)}#${f.id}`))
  const mailboxes = [...new Set(stored.mailboxes.map((m) => normEmail(m.email)))].filter((m) => !still.has(m))
  const folders = stored.folders
    .filter((f) => !nextFolders.has(`${normEmail(f.mailbox)}#${f.id}`))
    .map((f): SharedFolderKey => [me, normEmail(f.mailbox), f.id])
  return { mailboxes, folders }
}

/**
 * Stored rows → the list the sidebar, compose and send-as read: mailboxes in their stored order, folders by id,
 * without folders named like a system mailbox (as splitMailboxRows).
 */
export function toSharedItems(mailboxes: readonly SharedMailboxRow[], folders: readonly SharedMailboxFolderRow[]): SharedMailboxItem[] {
  const byMailbox = new Map<string, SharedMailboxFolderRow[]>()
  for (const f of folders) {
    const list = byMailbox.get(f.mailbox) ?? []
    list.push(f)
    byMailbox.set(f.mailbox, list)
  }
  return [...mailboxes]
    .sort((a, b) => a.position - b.position)
    .map((m) => {
      const own = withoutAliasFolders(sortById(byMailbox.get(m.email) ?? [])).map(
        (f): SharedMailboxFolder => ({
          id: f.id,
          email: f.email,
          path: f.path,
          title: f.title,
          type: f.type,
          color: f.color,
          special_use: f.special_use,
          is_system: f.is_system,
          ...(f.parent_id !== undefined && { parent_id: f.parent_id }),
          unread_count: f.unread_count,
          total_count: f.total_count,
        }),
      )
      return {
        id: m.share_id,
        owner_email: m.email,
        name: m.name,
        type: m.type,
        domain_name: m.domain_name,
        role: m.role,
        scope_type: m.scope_type,
        folder_ids: m.folder_ids,
        shared_by: m.shared_by ?? null,
        shared_by_name: m.shared_by_name ?? null,
        folders: own,
        unread_count: own.reduce((sum, f) => sum + (f.unread_count || 0), 0),
      }
    })
}

// ─── Which rows a count change may touch ───

/** Rows a count change of `mailbox` writes for the signed-in `viewer`. */
export type FolderRowsTarget = { kind: "own" } | { kind: "shared"; mailbox: string } | { kind: "none" }

/**
 * `mailbox` is the mailbox the change is about. The viewer's own mailbox: its own rows. Another
 * mailbox: that shared mailbox's rows, never the own rows (even for a folder of the same path). No
 * viewer or no mailbox: nothing.
 */
export function folderRowsTarget(mailbox: string | null | undefined, viewer: string | null | undefined): FolderRowsTarget {
  const me = normEmail(viewer)
  const box = normEmail(mailbox)
  if (!me || !box) return { kind: "none" }
  return box === me ? { kind: "own" } : { kind: "shared", mailbox: box }
}

/**
 * The mailbox a socket sync event is about. The server's live events name none (they go to the room of
 * the mailbox the socket registered for); replayed ones carry `userId`, the stream's mailbox. So: the
 * event's own mailbox when it has one, else the one this socket registered.
 */
export function syncEventMailbox(event: { userId?: unknown } | null | undefined, registered: string | null | undefined): string {
  const named = typeof event?.userId === "string" ? normEmail(event.userId) : ""
  return named || normEmail(registered)
}

/**
 * Counts a socket sync event may change: only the signed-in account's own rows. An event about another
 * mailbox (a shared one, or an account this socket registered for before a switch) changes no counts;
 * its counts come with @@SHARED_MAILBOX_UPDATED or the next sync.
 */
export function syncEventCountsApply(eventMailbox: string | null | undefined, viewer: string | null | undefined): boolean {
  return folderRowsTarget(eventMailbox, viewer).kind === "own"
}
