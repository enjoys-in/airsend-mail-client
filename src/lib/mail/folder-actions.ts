/**
 * What the sidebar's folder menu does: the API call, then the change in IndexedDB the sidebar and the
 * list read live. Always on the signed-in account's own mailbox, named on every request, so a shared
 * mailbox open in the sidebar is never the one changed.
 */
import { db } from "@/db"
import { API, type FolderWideResult } from "@/lib/api/handler"
import { applyFolderCounts, markListStale, syncFolderLabels } from "@/db/mailbox-sync"
import { normEmail } from "@/lib/mail/mailbox-rows"
import { reservedMailboxMessage } from "@/lib/mail/mailbox-aliases"

/** How many times one menu click calls a folder-wide action again while the API says the folder is not done. */
const MAX_FOLDER_ROUNDS = 25

type ApiAnswer<T> = { data: { success?: boolean; message?: string; result?: T } }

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

/** A sub-folder of `parentId`, in the parent's color. The list is read again so the new row shows under it. */
export async function createSubfolder(account: string, parentId: number, title: string, color?: string | null) {
  refuseReserved(title)
  const hex = typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color) ? color : undefined
  await ok(API.createFolder({ title, type: "FOLDER", parent_id: parentId, ...(hex && { color: hex }) }, account))
  await syncFolderLabels(account)
}

export async function renameFolder(account: string, id: number, title: string) {
  refuseReserved(title)
  await ok(API.updateFolder(id, { title }, account))
  await syncFolderLabels(account)
}

export async function recolorFolder(account: string, id: number, color: string) {
  // At once in the sidebar; the API's answer then confirms it (or the next sync puts the old one back)
  await db.mailboxes.update(id, { color }).catch(() => { })
  await ok(API.updateFolder(id, { color }, account))
}

/** A folder's mails go to the trash; a label is taken off its mails. Returns how many mails went to the trash. */
export async function deleteFolder(account: string, id: number): Promise<number> {
  const result = await ok(API.deleteFolder(id, account))
  await syncFolderLabels(account)
  await markListStale(account, ["deleted"])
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

/** The cached mails of `path` in the account's own mailbox (the trash view: folder "deleted"). */
const cachedMails = (account: string, path: string) => {
  const folder = path.toLowerCase()
  return db.mails
    .where("receipient")
    .equalsIgnoreCase(account)
    .filter((m) => (m.folder ?? "").toLowerCase() === folder)
}

/** Every unread mail of the folder marked read, on the server and in the cached list. */
export async function markFolderRead(account: string, path: string): Promise<number> {
  const me = normEmail(account)
  const { affected, counts } = await folderWide(() => API.markFolderRead(path, me))
  await cachedMails(me, path).modify((m) => { m.is_read = true }).catch(() => { })
  await applyFolderCounts(counts, me)
  return affected
}

/**
 * Every mail of the folder to the trash (in the trash: deleted for good). The cached copies leave the
 * folder, and the trash is marked stale so it loads them on its next open.
 */
export async function emptyFolder(account: string, path: string): Promise<number> {
  const me = normEmail(account)
  const { affected, counts } = await folderWide(() => API.emptyFolder(path, me))
  await cachedMails(me, path).delete().catch(() => { })
  await applyFolderCounts(counts, me)
  await markListStale(me, [path, "deleted"])
  return affected
}
