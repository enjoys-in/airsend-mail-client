import { instance } from "@/lib/api/api.instance"
import { axiosFetcher, cacheKey, configureNamespace, keyPrefix, peek, removeCached, revalidate, type Fetcher } from "@/lib/cache"
import { WithEtag } from "@/lib/cache/query-cache"
import { forgetMailboxLists } from "@/db/mailbox-sync"
import { forgetMailbox } from "@/lib/mail/load-raw-mail"
import type { SharedMailboxItem } from "@/store/mails"

/**
 * The shared mailboxes listed for the signed-in account (GET /api/v1/shared-mailboxes), through
 * the API cache: the sidebar renders the stored list at once, and the API is asked once per page
 * load (deduplicated), on focus, and on `@@SHARED_MAILBOX_UPDATED`. Never per request or per route.
 *
 * When an answer no longer lists a mailbox the previous one did, access to it was removed: its
 * mails, bodies, keys and cached reads are dropped from this browser (a security event, unlike a
 * sign-out, which keeps the account's own data).
 */
export const SHARED_MAILBOXES_NS = "mail:shared-mailboxes"
configureNamespace(SHARED_MAILBOXES_NS, { version: 1, maxEntries: 50 })

export const sharedMailboxesKey = (accountEmail: string) => cacheKey(accountEmail, SHARED_MAILBOXES_NS)

const fetchList = axiosFetcher<SharedMailboxItem[]>(instance, "/api/v1/shared-mailboxes", {
  select: (body) => {
    if (!body?.success) throw new Error(body?.message || "Could not load shared mailboxes")
    return Array.isArray(body.result) ? (body.result as SharedMailboxItem[]) : []
  },
})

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

export const fetchSharedMailboxes: Fetcher<SharedMailboxItem[]> = async (ctx) => {
  const before = peek<SharedMailboxItem[]>(ctx.key).data
  const outcome = await fetchList(ctx)
  // A 304 (not modified) changes nothing
  const after = outcome instanceof WithEtag ? (outcome.data as SharedMailboxItem[]) : Array.isArray(outcome) ? outcome : null
  if (after) {
    const account = ctx.key.slice(0, ctx.key.indexOf("::"))
    for (const mailbox of revokedMailboxes(before, after, [account])) void forgetRevokedMailbox(mailbox)
  }
  return outcome
}

/** Ask the API now (socket event): the sidebar and every other subscriber get the new list. */
export function refreshSharedMailboxes(accountEmail: string): Promise<SharedMailboxItem[] | undefined> {
  return revalidate(sharedMailboxesKey(accountEmail), fetchSharedMailboxes)
}
