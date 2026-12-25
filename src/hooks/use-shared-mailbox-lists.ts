"use client"
/** What is shared with a signed-in account, read live from IndexedDB (db/shared-mailboxes.ts). No request. */
import { useLiveQuery } from "dexie-react-hooks"
import { db } from "@/db"
import { sharedSyncedKey } from "@/db/shared-mailboxes"
import { normEmail, toSharedItems } from "@/lib/mail/mailbox-rows"
import type { SharedMailboxItem } from "@/store/mails"

export interface SharedMailboxLists {
  /** Shared mailboxes in their stored order, each with its folders by id. */
  list: SharedMailboxItem[]
  /** The list was fetched from the API on this browser at least once (else it is empty for lack of a sync). */
  synced: boolean
}

/** Live view of what is shared with `viewer`; undefined until the first read. */
export function useSharedMailboxLists(viewer: string | null | undefined): SharedMailboxLists | undefined {
  const me = normEmail(viewer)
  const result = useLiveQuery(async () => {
    if (!me) return { viewer: me, list: [] as SharedMailboxItem[], synced: false }
    const [mailboxes, folders, synced] = await Promise.all([
      db.shared_mailboxes.where("viewer").equals(me).toArray(),
      db.shared_mailbox_folders.where("viewer").equals(me).toArray(),
      db.sync_meta.get(sharedSyncedKey(me)),
    ])
    return { viewer: me, list: toSharedItems(mailboxes, folders), synced: !!synced }
  }, [me])
  // A result of the previous account (its query still running) is not shown for this one
  return result && result.viewer === me ? result : undefined
}
