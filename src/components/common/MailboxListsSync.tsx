"use client"
/**
 * The mail sidebar's lists, from IndexedDB only. Mounted once in the /v2 layout.
 *
 * A live query on the signed-in account's folder rows (`mailboxes`, by account) feeds the store the
 * sidebars, menus and settings read: every write to those rows (a sync, the counts a mail action or
 * a socket event writes) shows at once, with no request. Switching accounts shows that account's
 * stored list at once.
 *
 * The mailboxes shared with the account (shared_mailboxes / shared_mailbox_folders) are read the same
 * way, for compose's From list and send-as (store.sharedMailboxes).
 *
 * The API is asked only when the account's lists are due (sign-in, an added account, an account
 * never synced on this browser: see db/mailbox-sync.ts), on Sync, and on the server's folder events.
 * Never on mount, focus, a timer, or a shared-mailbox switch.
 */
import { useEffect, useRef } from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { db } from "@/db"
import { syncMailboxListsIfDue } from "@/db/mailbox-sync"
import { normEmail, splitMailboxRows, withLocalRows } from "@/lib/mail/mailbox-rows"
import { useAppSelector } from "@/store/hooks"
import { useMailStore } from "@/store/mails"
import { useSharedMailboxLists } from "@/hooks/use-shared-mailbox-lists"

export default function MailboxListsSync() {
  const account = normEmail(useAppSelector((s) => s.accounts.currAccount?.email))
  const guest = useAppSelector((s) => s.accounts.currAccount?.account_origin) === "guest"

  // [account, rows]: the rows are known to be this account's even while the next query runs
  const own = useLiveQuery(
    async () => [account, account ? await db.mailboxes.where("account").equals(account).toArray() : []] as const,
    [account],
  )

  const shownFor = useRef<string | null>(null)
  useEffect(() => {
    if (!own || own[0] !== account) return
    const { mailboxes, folders, labels } = splitMailboxRows(own[1])
    const store = useMailStore.getState()
    // Folders and labels made on this device (not saved yet) stay until the account changes
    const sameAccount = shownFor.current === account
    shownFor.current = account
    store.setAllMailbox(mailboxes)
    store.setAllFolders(sameAccount ? withLocalRows(folders, store.all_folders) : folders)
    store.setAllLabels(sameAccount ? withLocalRows(labels, store.all_labels) : labels)
  }, [own, account])

  const shared = useSharedMailboxLists(account)
  useEffect(() => {
    if (shared) useMailStore.getState().setSharedMailboxes(shared.list)
  }, [shared])

  // Sign-in, an added account, or one this browser never synced: fetch its lists once
  useEffect(() => {
    if (account) void syncMailboxListsIfDue(account, { guest })
  }, [account, guest])

  return null
}
