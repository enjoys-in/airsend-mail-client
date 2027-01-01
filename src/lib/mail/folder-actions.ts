/**
 * What the sidebar's folder menu does: the API call, then the change in IndexedDB the sidebar and the
 * list read live. Every request names the mailbox it is about (the account's own, or a mailbox shared
 * with it), so the mailbox open in the sidebar is never changed by mistake.
 */
import { db } from "@/db"
import { API, type FolderWideResult } from "@/lib/api/handler"
import { applyFolderCounts, markListStale, syncFolderLabels } from "@/db/mailbox-sync"
import { normEmail } from "@/lib/mail/mailbox-rows"
import { reservedMailboxMessage } from "@/lib/mail/mailbox-aliases"
import { readThreadRow } from "@/lib/mail/thread-row"

/** How many times one menu click calls a folder-wide action again while the API says the folder is not done. */
const MAX_FOLDER_ROUNDS = 25

type ApiAnswer<T> = { data: { success?: boolean; message?: string; result?: T } }

/** The signed-in account (`viewer`) and the mailbox whose folder it is: the same address for the own mailbox. */
export interface FolderTarget {
  viewer: string
  mailbox: string
}

const isShared = (t: FolderTarget) => normEmail(t.mailbox) !== normEmail(t.viewer)

/** The API's message for a refused call ({ success: false } or an HTTP error), else `fallback`. */
export function folderErrorMessage(error: unknown, fallback: string): string {
  const e = error as { response?: { data?: { message?: string } }; message?: string }
  return e?.response?.data?.message || fallback
}

async function ok<T>(call: Promise<ApiAnswer<T>>): Promise<T> {
  const { data } = await call
  if (!data?.success) throw { response: { data } }
  return data.result as T
}

function refuseReserved(title: string) {
  const reserved = reservedMailboxMessage(title)
  if (reserved) throw { response: { data: { message: reserved } } }
}

/** The mailbox's folder list again from the API: the own one, or the list of mailboxes shared with the viewer. */
async function reloadFolders(t: FolderTarget) {
  if (!isShared(t)) {
    await syncFolderLabels(t.viewer)
    return
  }
  const { syncSharedMailboxes } = await import("@/db/shared-mailboxes")
  await syncSharedMailboxes(t.viewer)
}

/** A sub-folder of `parentId`, in the parent's color. The list is read again so the new row shows. */
export async function createSubfolder(t: FolderTarget, parentId: number, title: string, color?: string | null) {
  refuseReserved(title)
  const hex = typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color) ? color : undefined
  await ok(API.createFolder({ title, type: "FOLDER", parent_id: parentId, ...(hex && { color: hex }) }, normEmail(t.mailbox)))
  await reloadFolders(t)
}

export async function renameFolder(t: FolderTarget, id: number, title: string) {
  refuseReserved(title)
  await ok(API.updateFolder(id, { title }, normEmail(t.mailbox)))
  await reloadFolders(t)
}

export async function recolorFolder(t: FolderTarget, id: number, color: string) {
  // At once in the sidebar; the API's answer then confirms it (or the next sync puts the old one back)
  if (isShared(t)) {
    await db.shared_mailbox_folders
      .where("[viewer+mailbox]")
      .equals([normEmail(t.viewer), normEmail(t.mailbox)])
      .and((f) => Number(f.id) === id)
      .modify((f) => { f.color = color })
      .catch(() => { })
  } else {
    await db.mailboxes.update(id, { color }).catch(() => { })
  }
  await ok(API.updateFolder(id, { color }, normEmail(t.mailbox)))
}

/** A folder's mails go to the trash; a label is taken off its mails. Returns how many mails went to the trash. */
export async function deleteFolder(t: FolderTarget, id: number): Promise<number> {
  const result = await ok(API.deleteFolder(id, normEmail(t.mailbox)))
  await reloadFolders(t)
  await markListStale(normEmail(t.mailbox), ["deleted"])
  return Number(result?.trashed_mails) || 0
}

/** Calls a folder-wide action until the API says the folder is done; the counts of the last round win. */
async function folderWide(call: () => Promise<ApiAnswer<FolderWideResult>>) {
  let affected = 0
  const counts: FolderWideResult["counts"] = {}
  for (let round = 0; round < MAX_FOLDER_ROUNDS; round++) {
    const result = await ok(call())
    affected += Number(result?.affected) || 0
    Object.assign(counts, result?.counts ?? {})
    if (result?.done !== false) break
  }
  return { affected, counts }
}

/** The cached mails of `path` in `mailbox` (mails are stored per mailbox; the trash view: folder "deleted"). */
const cachedMails = (mailbox: string, path: string) => {
  const folder = path.toLowerCase()
  return db.mails
    .where("receipient")
    .equalsIgnoreCase(mailbox)
    .filter((m) => (m.folder ?? "").toLowerCase() === folder)
}

/**
 * Every unread mail of the folder marked read, on the server and in the cached list. A cached row is a conversation,
 * bold while its unread_count is above 0 (isThreadUnread), so the count goes to 0 with is_read, or the rows stay bold.
 * The list is marked stale: its next load (at once when on screen) brings the server's rows.
 */
export async function markFolderRead(t: FolderTarget, path: string): Promise<number> {
  const box = normEmail(t.mailbox)
  const { affected, counts } = await folderWide(() => API.markFolderRead(path, box))
  const read = readThreadRow()
  await cachedMails(box, path).modify((m) => { Object.assign(m, read) }).catch(() => { })
  await applyFolderCounts(counts, box)
  await markListStale(box, [path])
  return affected
}

/**
 * Every mail of the folder to the trash (in the trash: deleted for good). The cached copies leave the
 * folder, and the trash is marked stale so it loads them on its next open.
 */
export async function emptyFolder(t: FolderTarget, path: string): Promise<number> {
  const box = normEmail(t.mailbox)
  const { affected, counts } = await folderWide(() => API.emptyFolder(path, box))
  await cachedMails(box, path).delete().catch(() => { })
  await applyFolderCounts(counts, box)
  await markListStale(box, [path, "deleted"])
  return affected
}
