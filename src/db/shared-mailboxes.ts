/**
 * The mailboxes shared with each signed-in account, in IndexedDB like the account's own folders:
 *   shared_mailboxes        [viewer+email]           which account it is shared with, address, name, role
 *   shared_mailbox_folders  [viewer+mailbox+id]      each shared mailbox's folders with their counts
 * (types and rules in lib/mail/mailbox-rows.ts). The sidebar, compose and send-as read them through
 * live queries (hooks/use-shared-mailbox-lists.ts); nothing here runs on mount, focus or a timer.
 *
 * GET /api/v1/shared-mailboxes is asked only with the account's other lists (sign-in, an added
 * account, an account never synced here, Sync) and on the server's @@SHARED_MAILBOX_UPDATED push
 * (access granted, changed or removed). Metadata only: no token or secret is stored.
 */
import { db } from "@/db"
import { normEmail, sharedRowsToDrop, toSharedItems, toSharedRows, type SharedMailboxApiItem } from "@/lib/mail/mailbox-rows"
import type { SharedMailboxItem } from "@/store/mails"

/** sync_meta row set when the viewer's list was last fetched. */
export const sharedSyncedKey = (viewer: string) => `shared_mailboxes::synced::${normEmail(viewer)}`

const running = new Map<string, Promise<SharedMailboxItem[] | null>>()

/**
 * Fetch the list shared with `viewer` into IndexedDB (one request per account at a time). Mailboxes
 * no longer shared, and folders a shared mailbox no longer lists, are removed; the mails, bodies and
 * keys this browser held for a mailbox no longer shared go too. Resolves with the list, or null.
 */
export function syncSharedMailboxes(viewer: string | null | undefined): Promise<SharedMailboxItem[] | null> {
  const me = normEmail(viewer)
  if (!me) return Promise.resolve(null)
  const current = running.get(me)
  if (current) return current
  const job = (async () => {
    const { instance } = await import("@/lib/api/api.instance")
    const { data } = await instance.get<{ success?: boolean; result?: SharedMailboxApiItem[] }>("/api/v1/shared-mailboxes")
    if (!data?.success || !Array.isArray(data.result)) return null
    const next = toSharedRows(me, data.result, Date.now())
    const legacy = await import("@/lib/mail/shared-mailboxes-cache")
    let revoked: string[] = []
    let firstSync = false
    await db.transaction("rw", db.shared_mailboxes, db.shared_mailbox_folders, db.sync_meta, async () => {
      const stored = {
        mailboxes: await db.shared_mailboxes.where("viewer").equals(me).toArray(),
        folders: await db.shared_mailbox_folders.where("viewer").equals(me).toArray(),
      }
      firstSync = stored.mailboxes.length === 0 && !(await db.sync_meta.get(sharedSyncedKey(me)))
      const drop = sharedRowsToDrop(stored, next, me)
      revoked = drop.mailboxes
      if (drop.mailboxes.length > 0) await db.shared_mailboxes.bulkDelete(drop.mailboxes.map((email): [string, string] => [me, email]))
      if (drop.folders.length > 0) await db.shared_mailbox_folders.bulkDelete(drop.folders)
      await db.shared_mailboxes.bulkPut(next.mailboxes)
      await db.shared_mailbox_folders.bulkPut(next.folders)
      await db.sync_meta.put({ key: sharedSyncedKey(me), value: String(Date.now()) })
    })
    const list = toSharedItems(next.mailboxes, next.folders)
    // The first sync here: what the API cache listed before (the list's old home) counts as the list before
    if (firstSync) revoked = legacy.revokedMailboxes(await legacy.legacySharedMailboxes(me), list, [me])
    for (const mailbox of revoked) if (mailbox !== me) void legacy.forgetRevokedMailbox(mailbox)
    if (firstSync) void legacy.dropLegacySharedMailboxesCache(me)
    return list
  })()
    .catch(() => null)
    .finally(() => running.delete(me))
  running.set(me, job)
  return job
}
