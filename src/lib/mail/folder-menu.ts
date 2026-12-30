/**
 * Pure rules of the sidebar's folder right-click menu: what a row's count shows, the folder tree
 * (sub-folders under their parent), and which menu items a row gets.
 *
 * No React and no Dexie here, so the rules run under the unit tests (folder-menu.test.ts).
 */

// ─── Count shown on a row ───

/** A row's count, chosen in its menu ("Change folder count"); saved per folder path in folders_settings.count_display. */
export type CountDisplay = "auto" | "unread" | "total" | "none"

export const COUNT_DISPLAYS: readonly CountDisplay[] = ["auto", "unread", "total", "none"]

export function readCountDisplay(value: unknown): CountDisplay {
  return typeof value === "string" && (COUNT_DISPLAYS as readonly string[]).includes(value) ? (value as CountDisplay) : "auto"
}

type Counts = { unread_count?: number | null; total_count?: number | null }

/**
 * The count a row shows for `mode`. auto: unread mail as a pill when there is some, else the total.
 * unread: only the unread mail (nothing when all is read). total: all mail. none: nothing.
 */
export function countShown(m: Counts, mode: CountDisplay): { count: number; unread: boolean } {
  const unread = Number(m.unread_count) || 0
  const total = Number(m.total_count) || 0
  switch (mode) {
    case "none":
      return { count: 0, unread: false }
    case "unread":
      return { count: unread, unread: unread > 0 }
    case "total":
      return { count: total, unread: false }
    default:
      return unread > 0 ? { count: unread, unread: true } : { count: total, unread: false }
  }
}

/** The menu's header: "12 items (3 unread)". */
export function folderSummary(m: Counts): string {
  const total = Number(m.total_count) || 0
  const unread = Number(m.unread_count) || 0
  const items = `${total} ${total === 1 ? "item" : "items"}`
  return unread > 0 ? `${items} (${unread} unread)` : items
}

// ─── Folder tree ───

type TreeRow = { id?: number | string | null; parent_id?: number | string | null }

const key = (v: number | string | null | undefined): string | null =>
  v === null || v === undefined || v === "" ? null : String(v)

/**
 * The folders with each sub-folder right under its parent, `depth` levels in. Siblings keep the order
 * they have in `rows`. A folder whose parent is not in `rows` (or that is part of a parent loop) is
 * shown at the top level, so no folder is ever left out.
 */
export function folderTree<T extends TreeRow>(rows: readonly T[]): { item: T; depth: number }[] {
  const ids = new Set(rows.map((r) => key(r.id)).filter((k): k is string => k !== null))
  const children = new Map<string, T[]>()
  const roots: T[] = []
  for (const row of rows) {
    const parent = key(row.parent_id)
    if (parent !== null && parent !== key(row.id) && ids.has(parent)) {
      const list = children.get(parent) ?? []
      list.push(row)
      children.set(parent, list)
    } else {
      roots.push(row)
    }
  }
  const out: { item: T; depth: number }[] = []
  const placed = new Set<T>()
  const visit = (row: T, depth: number) => {
    if (placed.has(row)) return
    placed.add(row)
    out.push({ item: row, depth })
    const id = key(row.id)
    for (const child of (id !== null && children.get(id)) || []) visit(child, depth + 1)
  }
  for (const root of roots) visit(root, 0)
  // Folders only reachable through a parent loop: top level
  for (const row of rows) visit(row, 0)
  return out
}

// ─── Menu items ───

/** mailbox: a system mailbox (Inbox, Sent...); folder: a user folder; label: a label (a tag on mails, not a folder). */
export type FolderRowKind = "mailbox" | "folder" | "label"

export interface FolderMenuState {
  createSubfolder: boolean
  rename: boolean
  color: boolean
  count: boolean
  remove: boolean
  empty: boolean
  markAllRead: boolean
  openInNewWindow: boolean
}

/**
 * Which items of the menu are enabled for a row. System mailboxes keep their name, cannot be deleted
 * and have no sub-folders (the API refuses all three); a folder with sub-folders is deleted only after
 * them. A label is a tag, so it has nothing to empty or mark read as a folder.
 */
export function folderMenuState(kind: FolderRowKind, opts: { isSystem?: boolean; hasChildren?: boolean; total?: number; unread?: number } = {}): FolderMenuState {
  const system = kind === "mailbox" || !!opts.isSystem
  const isLabel = kind === "label"
  return {
    createSubfolder: !system && !isLabel,
    rename: !system,
    color: !system,
    count: true,
    remove: !system && !opts.hasChildren,
    empty: !isLabel && (Number(opts.total) || 0) > 0,
    markAllRead: !isLabel && (Number(opts.unread) || 0) > 0,
    openInNewWindow: true,
  }
}
