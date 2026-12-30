/**
 * When a mailbox's list must come from the API, and how API results are written into IndexedDB.
 *
 * A folder list is fetched from the API only when its cached copy cannot be trusted:
 *   - it was never fetched (no record),
 *   - something marked it stale (an event the cache can't apply, e.g. mail arriving while offline),
 *   - or it is older than LIST_MAX_AGE_MS (a safety net for events missed while no tab was open).
 * New mail, read/unread, moves and deletes are applied to IndexedDB directly and don't trigger a fetch.
 * Folder counts come with the list response and with each action's response, so the sidebar never
 * asks for them separately.
 */
import { airsendDB, db } from "@/db";
import { useMailStore } from "@/store/mails";
import { changedFolders, droppedIds, folderRowsTarget, normEmail, sameCounts, sortById, toMailboxRows, type MailboxRow } from "@/lib/mail/mailbox-rows";
import type { MailBoxListAPIResponse } from "@/lib/types/MailBoxListResponse.interface";
import { canonicalMailboxPath } from "@/lib/mail/mailbox-aliases";
import { getActiveMailbox } from "@/lib/api/mailbox-context";
import { CustomEventKey } from "@/hooks/use-custom-event";

const LIST_MAX_AGE_MS = 30 * 60 * 1000;

type ListSync = { synced_at: number; stale: boolean };
type FolderCounts = { total_count: number; unread_count: number; read_count?: number };

/** Result of PATCH /update-mail-event: every message touched (whole threads for moves/deletes) and folder counts. */
export interface MailEventResult {
    message_ids: string[];
    counts: Record<string, FolderCounts>;
}

const prefixOf = (email: string) => `list_sync::${email.toLowerCase()}::`;
const keyOf = (email: string, folder: string) => `${prefixOf(email)}${folder.toLowerCase()}`;

function parse(value: string | undefined): ListSync | null {
    if (!value) return null;
    try {
        return JSON.parse(value) as ListSync;
    } catch {
        return null;
    }
}

/** True when the folder's list has to be fetched from the API. */
export async function needsListFetch(email: string, folder: string): Promise<boolean> {
    try {
        const state = parse((await db.sync_meta.get(keyOf(email, folder)))?.value);
        if (!state) return true;
        return state.stale || Date.now() - state.synced_at > LIST_MAX_AGE_MS;
    } catch {
        return true;
    }
}

/** Records that the folder's list was just fetched. */
export async function markListSynced(email: string, folder: string): Promise<void> {
    const state: ListSync = { synced_at: Date.now(), stale: false };
    await db.sync_meta.put({ key: keyOf(email, folder), value: JSON.stringify(state) }).catch(() => { });
}

/**
 * Marks folder lists stale so the next open fetches them once. Without folders: every folder of the account.
 * A folder with no record needs no mark: it is fetched on open anyway.
 */
export async function markListStale(email: string | undefined | null, folders?: string[]): Promise<void> {
    if (!email) return;
    const markStale = (row: { value: string }) => {
        const state = parse(row.value);
        if (state) row.value = JSON.stringify({ ...state, stale: true });
    };
    try {
        if (!folders) {
            await db.sync_meta.where("key").startsWith(prefixOf(email)).modify(markStale);
            return;
        }
        const keys = [...new Set(folders.filter(Boolean).map((f) => keyOf(email, f)))];
        if (keys.length > 0) await db.sync_meta.where("key").anyOf(keys).modify(markStale);
    } catch { }
}

/** Same, for the account on screen (used where only the event is known, not the account). */
export const markCurrentListStale = (folders?: string[]) => markListStale(airsendDB.getMailAccount(), folders);

/** Fields a count change writes. */
type CountFields = { total_count: number; unread_count: number; read_count: number };

/**
 * Change the stored counts of folder `path` of `mailbox`: the signed-in account's own folders, or
 * (when `mailbox` is a shared mailbox) that mailbox's folder rows. Without `mailbox`: the mailbox on
 * screen (the shared mailbox open in the sidebar, else the account's own). Only rows of the signed-in
 * account change; the sidebar reads them through live queries, so the store follows on its own.
 */
export async function modifyFolderRows(path: string | null | undefined, change: (row: CountFields) => void, mailbox?: string | null): Promise<void> {
    const viewer = normEmail(airsendDB.getMailAccount());
    const folder = (path ?? "").toLowerCase();
    if (!viewer || !folder) return;
    const target = folderRowsTarget(normEmail(mailbox === undefined ? useMailStore.getState().activeSharedMailbox : mailbox) || viewer, viewer);
    if (target.kind === "none") return;
    if (target.kind === "shared") {
        // A mailbox shared with the account: its folder rows (shared_mailbox_folders), never the own ones
        await db.shared_mailbox_folders
            .where("[viewer+mailbox]")
            .equals([viewer, target.mailbox])
            .and((f) => (f.path ?? "").toLowerCase() === folder)
            .modify((f) => change(f))
            .catch(() => { });
        return;
    }
    await db.mailboxes
        .where("account")
        .equals(viewer)
        .and((m) => (m.path ?? "").toLowerCase() === folder)
        .modify((m) => change(m))
        .catch(() => { });
}

/** Writes server folder counts of the mailbox on screen into its stored folder rows; the sidebar reads them live. */
export async function applyFolderCounts(counts: Record<string, FolderCounts> | undefined | null, mailbox?: string | null): Promise<void> {
    if (!counts) return;
    for (const [path, c] of Object.entries(counts)) {
        const total = Number(c?.total_count) || 0;
        const unread = Number(c?.unread_count) || 0;
        await modifyFolderRows(path, (m) => {
            m.total_count = total;
            m.unread_count = unread;
            m.read_count = Math.max(0, total - unread);
        }, mailbox);
    }
}

/** Optimistically adjust a folder's unread count (e.g. +1 / -1) until server counts arrive. */
export async function adjustFolderUnreadCount(folder: string | undefined | null, delta: number, mailbox?: string | null): Promise<void> {
    if (!folder || delta === 0) return;
    await modifyFolderRows(folder, (m) => {
        const nextUnread = Math.max(0, (Number(m.unread_count) || 0) + delta);
        m.unread_count = nextUnread;
        m.read_count = Math.max(0, (Number(m.total_count) || 0) - nextUnread);
    }, mailbox);
}

/** Add `delta` to one count of a folder (socket events of the account's own mail). */
export async function shiftFolderCount(folder: string | undefined | null, field: "total_count" | "unread_count", delta: number, mailbox?: string | null): Promise<void> {
    if (!folder || delta === 0) return;
    await modifyFolderRows(folder, (m) => {
        m[field] = Math.max(0, (Number(m[field]) || 0) + delta);
        if (field === "unread_count") m.read_count = Math.max(0, (Number(m.total_count) || 0) - m.unread_count);
    }, mailbox);
}

/**
 * Applies a mail action's API result to IndexedDB and returns the message ids it touched.
 * `removesMail`: the action took the mails out of the folder on screen (delete, move, archive, spam), so
 * every message of the thread leaves the cache, and the folders they went to are marked stale (their
 * cached lists don't have them yet).
 */
export async function applyMailActionResult(opts: {
    result: MailEventResult | null | undefined;
    fallbackIds: string[];
    currentFolder: string;
    removesMail: boolean;
}): Promise<string[]> {
    const { result, fallbackIds, currentFolder, removesMail } = opts;
    const ids = result?.message_ids?.length ? result.message_ids : fallbackIds;
    if (removesMail && ids.length > 0) {
        // The copies in the mailbox on screen: a shared mailbox's rows are not the account's own
        const shared = useMailStore.getState().activeSharedMailbox;
        await airsendDB.deleteMailsIn(shared, ids);
        const current = currentFolder.toLowerCase();
        const destinations = Object.keys(result?.counts ?? {}).filter((f) => f.toLowerCase() !== current);
        await (shared ? markListStale(shared, destinations) : markCurrentListStale(destinations));
    }
    await applyFolderCounts(result?.counts);
    if (removesMail && ids.length > 0) refreshSharedQuotaAfterTrash(currentFolder);
    return ids;
}

/**
 * Mail taken out of a shared mailbox's trash (deleted for good, or restored): the storage bar asks for that
 * mailbox's quota again (QuotaComponent). Its usage changes reach only the owner's socket; the account's own
 * bar follows its socket and needs nothing here. The mailbox is the one the request went to (the tab's).
 */
function refreshSharedQuotaAfterTrash(currentFolder: string) {
    if (typeof window === "undefined") return;
    if ((canonicalMailboxPath(currentFolder.toLowerCase()) ?? "") !== "deleted") return;
    const mailbox = normEmail(getActiveMailbox());
    if (!mailbox || mailbox === normEmail(airsendDB.getMailAccount())) return;
    window.dispatchEvent(new CustomEvent(CustomEventKey.RefreshQuota, { detail: { mailbox } }));
}

/** Shared access to `mailbox` was removed: its mails and list state go from this browser. */
export async function forgetMailboxLists(mailbox: string): Promise<void> {
    const box = mailbox.trim().toLowerCase();
    if (!box) return;
    await db.mails.where("receipient").equalsIgnoreCase(box).delete().catch(() => { });
    await db.sync_meta.where("key").startsWith(prefixOf(box)).delete().catch(() => { });
}

// ─── Folder list refresh ───
//
// The sidebar never asks the API for its lists: it reads IndexedDB through live queries
// (components/common/MailboxListsSync.tsx). The lists are fetched only:
//   - at sign-in / when an account is added (markMailboxSyncDue, then the first sync of that account),
//   - for an account this browser has never synced (no stored list to show),
//   - when the user presses Sync (syncMailboxLists),
//   - when the server pushes a change of the list (folder.created / folder.renamed / folder.deleted;
//     @@SHARED_MAILBOX_UPDATED for the shared mailboxes).

const syncDueKey = (email: string) => `airsend:mailbox-sync-due:${email}`;
const syncedKey = (email: string) => `mailboxes::synced::${email}`;

/** Sign-in (or an added account): its lists are fetched once on its next start. Set before the account is. */
export function markMailboxSyncDue(email: string | null | undefined): void {
    const me = normEmail(email);
    if (!me) return;
    try {
        localStorage.setItem(syncDueKey(me), "1");
    } catch { }
}

/** True when the account's lists must come from the API: just signed in, or never synced here. */
export async function needsMailboxSync(email: string | null | undefined): Promise<boolean> {
    const me = normEmail(email);
    if (!me) return false;
    try {
        if (localStorage.getItem(syncDueKey(me))) return true;
    } catch { }
    try {
        return !(await db.sync_meta.get(syncedKey(me)));
    } catch {
        return true;
    }
}

async function markMailboxesSynced(email: string): Promise<void> {
    try {
        localStorage.removeItem(syncDueKey(email));
    } catch { }
    await db.sync_meta.put({ key: syncedKey(email), value: String(Date.now()) }).catch(() => { });
}

const folderSyncs = new Map<string, Promise<MailboxRow[] | null>>();

/**
 * Fetch the account's folder/label list from the API into `mailboxes` (one request per account at
 * a time: callers meanwhile share it). Folders the answer no longer has leave the table. Always the
 * account's own list, also while a shared mailbox is open. Resolves with the rows by id, or null.
 */
export function syncFolderLabels(email: string | null | undefined): Promise<MailboxRow[] | null> {
    const me = normEmail(email);
    if (!me) return Promise.resolve(null);
    const running = folderSyncs.get(me);
    if (running) return running;
    const job = (async () => {
        const [{ instance }, { MailLablesType }] = await Promise.all([import("@/lib/api/api.instance"), import("@/lib/types/MailBoxListResponse.interface")]);
        const { data } = await instance.get<{ success?: boolean; result?: MailBoxListAPIResponse[] }>(`/api/v1/get-folder-labels?type=${MailLablesType.ALL}`, {
            headers: { "X-Mailbox-Email": me },
        });
        if (!data?.success || !Array.isArray(data.result)) return null;
        const rows = toMailboxRows(me, data.result);
        await db.transaction("rw", db.mailboxes, async () => {
            const stored = await db.mailboxes.where("account").equals(me).toArray();
            const gone = droppedIds(stored, rows);
            if (gone.length > 0) await db.mailboxes.bulkDelete(gone);
            await db.mailboxes.bulkPut(rows);
        });
        return sortById(rows);
    })()
        .catch(() => null)
        .finally(() => folderSyncs.delete(me));
    folderSyncs.set(me, job);
    return job;
}

/**
 * Sync / Sync all, sign-in: the account's folder list and the mailboxes shared with it (with their
 * folders and counts) from the API into IndexedDB. A guest has no folders of its own, only shared ones.
 */
export async function syncMailboxLists(email: string | null | undefined, opts: { guest?: boolean } = {}): Promise<boolean> {
    const me = normEmail(email);
    if (!me) return false;
    const { syncSharedMailboxes } = await import("./shared-mailboxes");
    const [own, shared] = await Promise.all([opts.guest ? Promise.resolve(true) : syncFolderLabels(me).then((r) => r !== null), syncSharedMailboxes(me)]);
    const ok = own && shared !== null;
    if (ok) await markMailboxesSynced(me);
    return ok;
}

/**
 * The refresh icon of one folder of the account, or of `mailbox` (a mailbox shared with it): ask the API
 * for its total and unread, and compare them with the stored ones. The same: nothing is written or loaded. Different: the counts are
 * stored and the folder's list is marked stale, so it loads again on its next open (the caller reloads
 * it at once when it is on screen). Resolves with true when the folder changed.
 */
export async function refreshFolderIfChanged(email: string | null | undefined, path: string, mailbox?: string | null): Promise<boolean> {
    const me = normEmail(email);
    if (!me || !path) return false;
    const box = normEmail(mailbox) || me;
    const { API } = await import("@/lib/api/handler");
    const { data } = await API.getMailboxUnReadCount(path, box);
    if (!data?.success || !data.result) return false;
    const folder = path.toLowerCase();
    const inFolder = (f: { path?: string | null }) => (f.path ?? "").toLowerCase() === folder;
    const stored = box === me
        ? await db.mailboxes.where("account").equals(me).and(inFolder).first()
        : await db.shared_mailbox_folders.where("[viewer+mailbox]").equals([me, box]).and(inFolder).first();
    if (sameCounts(stored, data.result)) return false;
    await applyFolderCounts({ [path]: data.result }, box);
    await markListStale(box, [path]);
    return true;
}

/**
 * Sync all: every folder list and count of the account, and of the mailboxes shared with it. A folder
 * whose counts changed is marked stale, so its mails load again on its next open; the others keep
 * their stored mails. The folder on screen is reloaded by the caller.
 */
export async function syncAllMail(email: string | null | undefined, opts: { guest?: boolean } = {}): Promise<boolean> {
    const me = normEmail(email);
    if (!me) return false;
    const read = async () => {
        const [own, shared] = await Promise.all([
            db.mailboxes.where("account").equals(me).toArray(),
            db.shared_mailbox_folders.where("viewer").equals(me).toArray(),
        ]);
        return [...own.map((f) => ({ ...f, mailbox: me })), ...shared];
    };
    const before = await read();
    const ok = await syncMailboxLists(me, opts);
    const after = await read();
    for (const mailbox of new Set(after.map((f) => f.mailbox))) {
        const of = (rows: typeof after) => rows.filter((f) => f.mailbox === mailbox);
        await markListStale(mailbox, changedFolders(of(before), of(after)));
    }
    return ok;
}

/** At start and on an account switch: fetch only when the account must be (see needsMailboxSync). */
export async function syncMailboxListsIfDue(email: string | null | undefined, opts: { guest?: boolean } = {}): Promise<void> {
    if (await needsMailboxSync(email)) await syncMailboxLists(email, opts);
}
