/**
 * The rows the mail sidebar is drawn from, as stored in IndexedDB (db/index.ts), and the pure rules
 * for them.
 *
 * No Dexie and no React here, so the rules run under the unit tests (mailbox-rows.test.ts).
 *
 * Order: rows are shown by their server id, ascending, the order the folders were created in
 * (Inbox, Sent, Drafts, ... then the user's folders). The folder API answers by title, and that
 * order is never used. Rows without an id (a folder created on this device, not saved yet) come
 * last, in the order they were added.
 */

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
