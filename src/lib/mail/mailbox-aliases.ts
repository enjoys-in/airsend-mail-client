/**
 * The system mailboxes every account has and the other names each one goes by. "Trash" and "Deleted Items" are
 * the Trash mailbox (path `deleted`), "Junk" is Spam (`spam`), "Sent Items" is Sent (`sent`): one mailbox each,
 * shown once, by one name.
 *
 * The same list as the API (apiv2 src/core/utils/mailbox-aliases.ts) and the IMAP server (specialUseForName), so
 * the three agree. Names match trimmed and case-insensitively; nothing else is normalised.
 *
 * No React and no "@/" imports: the unit test (mailbox-aliases.test.ts) runs this file as is.
 */
export type SystemMailboxPath = "inbox" | "sent" | "archive" | "drafts" | "spam" | "deleted" | "snoozed"

/** Every name a system mailbox answers to, its own path first. */
export const MAILBOX_ALIASES: Readonly<Record<SystemMailboxPath, readonly string[]>> = {
  inbox: ["inbox"],
  sent: ["sent", "sent mail", "sent items", "sent messages"],
  archive: ["archive"],
  drafts: ["drafts", "draft"],
  spam: ["spam", "junk", "junk mail", "junk email", "junk e-mail", "bulk", "bulk mail"],
  deleted: ["deleted", "trash", "deleted items", "deleted messages", "bin", "recycle bin"],
  snoozed: ["snoozed"],
}

/** The one name each system mailbox is shown by: `deleted` is "Trash", `spam` is "Spam", `sent` is "Sent". */
export const SYSTEM_MAILBOX_LABELS: Readonly<Record<SystemMailboxPath, string>> = {
  inbox: "Inbox",
  sent: "Sent",
  archive: "Archive",
  drafts: "Drafts",
  spam: "Spam",
  deleted: "Trash",
  snoozed: "Snoozed",
}

const BY_NAME = new Map<string, SystemMailboxPath>(
  (Object.keys(MAILBOX_ALIASES) as SystemMailboxPath[]).flatMap((path) =>
    MAILBOX_ALIASES[path].map((name) => [name, path] as const),
  ),
)

const key = (value: unknown): string => String(value ?? "").trim().toLowerCase()

/** The system mailbox `nameOrPath` names ("Trash", "junk", " Sent Items "), else null. */
export function canonicalSystemPath(nameOrPath: string | null | undefined): SystemMailboxPath | null {
  return BY_NAME.get(key(nameOrPath)) ?? null
}

/** A folder path as the server files mail under it: an alias becomes its system mailbox, any other path is kept. */
export function canonicalMailboxPath(path: string): string
export function canonicalMailboxPath(path: string | null | undefined): string | undefined
export function canonicalMailboxPath(path: string | null | undefined): string | undefined {
  if (path === null || path === undefined) return undefined
  return canonicalSystemPath(path) ?? path
}

/** The display name of a system mailbox's own path ("deleted" → "Trash"); null for any other path. */
export function systemMailboxLabel(path: string | null | undefined): string | null {
  const system = canonicalSystemPath(path)
  return system && key(path) === system ? SYSTEM_MAILBOX_LABELS[system] : null
}

/** The name a folder row is shown by: a system mailbox's one name, else its title (else its path). */
export function mailboxTitle(row: { path?: string | null; title?: string | null }): string {
  return systemMailboxLabel(row.path) ?? (row.title || row.path || "")
}

/** "“Trash” is the Trash mailbox; use that", as the API answers (400 reserved_mailbox_name); null for a free name. */
export function reservedMailboxMessage(name: string): string | null {
  const system = canonicalSystemPath(name)
  return system ? `“${name.trim()}” is the ${SYSTEM_MAILBOX_LABELS[system]} mailbox; use that` : null
}

type FolderRow = { id?: number | string | null; path?: string | null; title?: string | null; is_system?: boolean | null; type?: string | null }

/**
 * A folder row that only duplicates a system mailbox: not a system folder, not a label, titled or pathed like one
 * ("Trash" next to `deleted`) while not at that mailbox's own path.
 */
export function isAliasFolder(row: FolderRow): boolean {
  if (row.is_system) return false
  if (key(row.type) === "label") return false
  const path = key(row.path)
  const system = canonicalSystemPath(path) ?? canonicalSystemPath(row.title)
  return system !== null && path !== system
}

/**
 * A folder list as it is shown: no alias folder, and each system mailbox once (the lowest id when its path is
 * listed twice). The order is kept, so this sits on top of the by-id order.
 */
export function withoutAliasFolders<T extends FolderRow>(rows: readonly T[]): T[] {
  const owner = new Map<string, T>()
  for (const row of rows) {
    const path = key(row.path)
    if (canonicalSystemPath(path) !== path) continue
    const kept = owner.get(path)
    if (!kept || Number(row.id) < Number(kept.id)) owner.set(path, row)
  }
  return rows.filter((row) => {
    if (isAliasFolder(row)) return false
    const kept = owner.get(key(row.path))
    return !kept || kept === row
  })
}

/**
 * The path a /v2/u/mail/[folder] route should be at, when it is not already: "trash" → "deleted",
 * "Junk" → "spam", "Sent%20Items" → "sent". Null when the route is fine as it is (a system path or any folder).
 */
export function canonicalFolderRoute(segment: string | null | undefined): string | null {
  let name = String(segment ?? "")
  try {
    name = decodeURIComponent(name)
  } catch {
    // a malformed escape: matched as it is
  }
  const system = canonicalSystemPath(name)
  return system && system !== name ? system : null
}
