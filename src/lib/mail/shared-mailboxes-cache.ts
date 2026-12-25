import { cacheKey, configureNamespace, getCached, keyPrefix, removeCached } from "@/lib/cache"
import { forgetMailboxLists } from "@/db/mailbox-sync"
import { forgetMailbox } from "@/lib/mail/load-raw-mail"
import type { SharedMailboxItem } from "@/store/mails"

/**
 * Cleanup for shared mailboxes. The list itself lives in IndexedDB (db/shared-mailboxes.ts): a sync
 * that no longer lists a mailbox drops its rows, and its mails, bodies, keys and cached reads go from
 * this browser with forgetRevokedMailbox (a security event, unlike a sign-out, which keeps the
 * account's own data).
 */

/** Where the list was kept before it moved to IndexedDB (the API cache); dropped after the first sync. */
const LEGACY_SHARED_MAILBOXES_NS = "mail:shared-mailboxes"
// As it was configured, so its stored copy still reads
configureNamespace(LEGACY_SHARED_MAILBOXES_NS, { version: 1, maxEntries: 50 })

/** Mailboxes in `before` and not in `after` (lower-cased), never one of `own`. */
export function revokedMailboxes(before: SharedMailboxItem[] | undefined, after: SharedMailboxItem[], own: string[] = []): string[] {
  if (!before?.length) return []
  const still = new Set([...after.map((m) => m.owner_email.toLowerCase()), ...own.map((e) => e.toLowerCase())])
  return [...new Set(before.map((m) => m.owner_email.toLowerCase()))].filter((m) => !still.has(m))
}

/** Drop what this browser holds for a mailbox the account lost access to. */
export async function forgetRevokedMailbox(mailbox: string): Promise<void> {
  await Promise.allSettled([forgetMailbox(mailbox), forgetMailboxLists(mailbox), removeCached(keyPrefix(mailbox))])
}

/** The copy of the account's list the API cache kept before the list moved to IndexedDB, if any. */
export async function legacySharedMailboxes(accountEmail: string): Promise<SharedMailboxItem[] | undefined> {
  const list = await getCached<SharedMailboxItem[]>(cacheKey(accountEmail, LEGACY_SHARED_MAILBOXES_NS)).catch(() => undefined)
  return Array.isArray(list) ? list : undefined
}

/** Drop that copy (after the first sync into IndexedDB). */
export async function dropLegacySharedMailboxesCache(accountEmail: string): Promise<void> {
  await removeCached(cacheKey(accountEmail, LEGACY_SHARED_MAILBOXES_NS)).catch(() => undefined)
}
