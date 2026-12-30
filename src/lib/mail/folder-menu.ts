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

/**
 * The key of a folder's count choice in count_display: its path for the account's own folders; for a
 * mailbox shared with it "<mailbox>/<path>", so its Inbox has its own choice next to the own Inbox.
 */
export function countDisplayKey(path: string, mailbox?: string | null): string {
  const p = (path ?? "").toLowerCase()
  const box = (mailbox ?? "").trim().toLowerCase()
  return box ? `${box}/${p}` : p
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

// ─── Color ───

/**
 * A folder's chosen color (#RRGGBB), or undefined for none. "#000000" is the database column's default, given to
 * system mailboxes and to folders made without a color; it is never offered in the menu, so it means "not chosen"
 * (drawn as the row's usual color, not black, which would vanish in the dark theme).
 */
export function folderTint(color: unknown): string | undefined {
  if (typeof color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(color)) return undefined
  return color.toLowerCase() === "#000000" ? undefined : color
}

/** Settings, Folders and labels: "Enable custom folder colors" and "Inherit color from parent folder" (on when unset). */
export interface FolderColorOptions {
  use: boolean;
  inherit: boolean;
}

export function readFolderColorOptions(settings: { use_folder_colors?: unknown; inherit_parent_color?: unknown } | null | undefined): FolderColorOptions {
  return { use: settings?.use_folder_colors !== false, inherit: settings?.inherit_parent_color !== false };
}

const hasOwnColor = (color: unknown) =>
  folderTint(color) !== undefined || (typeof color === "string" && color !== "" && !color.startsWith("#"));

/**
 * The color a sidebar row shows: none when folder colors are off; its own; else, with inheriting on, the nearest
 * parent's that has one. As stored (#RRGGBB, or a Tailwind class for a folder made on this device).
 */
export function folderColorOf<T extends TreeRow & { color?: unknown }>(
  row: T,
  rows: readonly T[],
  options: FolderColorOptions,
): unknown {
  if (!options.use) return undefined;
  if (hasOwnColor(row.color) || !options.inherit) return hasOwnColor(row.color) ? row.color : undefined;
  const byId = new Map(rows.map((r) => [key(r.id), r]));
  const seen = new Set<string>();
  let parent = key(row.parent_id);
  while (parent !== null && !seen.has(parent)) {
    seen.add(parent);
    const up = byId.get(parent);
    if (!up) break;
    if (hasOwnColor(up.color)) return up.color;
    parent = key(up.parent_id);
  }
  return undefined;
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

/** A role a mailbox is shared with (store/mails SharedMailboxRole). */
export type ShareRole = "read" | "manage" | "send_as"

/** What the viewer may do in a mailbox: everything in their own; in a shared one, what its share allows. */
export interface FolderAccess {
  /** Delete mail (empty): the manage role or above. */
  canManage: boolean
  /** Create, rename, recolor and delete folders: the manage role or above on a share of the whole mailbox. */
  canEditFolders: boolean
}

export const OWN_MAILBOX_ACCESS: FolderAccess = { canManage: true, canEditFolders: true }

/**
 * Access of a share, as the API checks it: read state needs only the read role; deleting mail needs
 * manage (send_as ranks above it); folders change only on a share of the whole mailbox, not one
 * limited to some folders.
 */
export function shareAccess(role: ShareRole | null | undefined, scope: "mailbox" | "folders" | null | undefined): FolderAccess {
  const canManage = role === "manage" || role === "send_as"
  return { canManage, canEditFolders: canManage && scope !== "folders" }
}

/**
 * Which items of the menu are enabled for a row. System mailboxes keep their name, cannot be deleted
 * and have no sub-folders (the API refuses all three), but take a color (it tints their icon); a folder
 * with sub-folders is deleted only after them. A label is a tag, so it has nothing to empty or mark read as a folder. `access` narrows it
 * further in a shared mailbox.
 */
export function folderMenuState(
  kind: FolderRowKind,
  opts: { isSystem?: boolean; hasChildren?: boolean; total?: number; unread?: number; access?: FolderAccess } = {},
): FolderMenuState {
  const system = kind === "mailbox" || !!opts.isSystem
  const isLabel = kind === "label"
  const { canManage, canEditFolders } = opts.access ?? OWN_MAILBOX_ACCESS
  return {
    createSubfolder: canEditFolders && !system && !isLabel,
    rename: canEditFolders && !system,
    color: canEditFolders,
    count: true,
    remove: canEditFolders && !system && !opts.hasChildren,
    empty: canManage && !isLabel && (Number(opts.total) || 0) > 0,
    markAllRead: !isLabel && (Number(opts.unread) || 0) > 0,
    openInNewWindow: true,
  }
}
