/**
 * Event Bridge - Event Handlers
 * Maps each BridgeEvent type to a Dexie write operation.
 * Pure async functions — no React, no side effects beyond DB writes.
 */

import { airsendDB, db, mailKeyOf } from '@/db';
import { markCurrentListStale, modifyFolderRows, shiftFolderCount, syncFolderLabels } from '@/db/mailbox-sync';
import { syncEventCountsApply } from '@/lib/mail/mailbox-rows';
import { isThreadUnread, rowAfterReadEvent } from '@/lib/mail/thread-row';
import { BridgeEvent } from './constants';
import { ARRIVAL_ECHO_WAIT_MS, isArrivalEcho } from './arrival-echo';
import type {
  MessageMovedPayload,
  FolderCreatedPayload,
  FolderRenamedPayload,
  FolderEmptiedPayload,
  LabelPayload,
  DraftPayload,
  EventHandler,
} from './types';

// ─── Mailbox Count Helpers ───

/**
 * A socket event changes counts only when it is about the signed-in account's own mailbox (`mailbox`,
 * set by the bridge): never the own rows from another mailbox's event (see syncEventCountsApply).
 */
async function incrementMailboxCount(mailbox: string | undefined, folderPath: string, field: 'unread_count' | 'total_count', delta: number = 1): Promise<void> {
  const viewer = airsendDB.getMailAccount();
  if (!syncEventCountsApply(mailbox, viewer)) return;
  await shiftFolderCount(folderPath, field, delta, viewer);
}

// ─── Payload helpers ───
// Web actions arrive from the API as { messageIds: [...], folder, targetFolder, action };
// IMAP / restore events as { messageId, fromFolder, toFolder }. Both are accepted.

/** Folder the web client lists trashed mail under (`/u/mail/deleted`). */
const TRASH_FOLDER = 'deleted';

type AnyMessagePayload = Partial<MessageMovedPayload> & {
  messageIds?: string[];
  folder?: string;
  targetFolder?: string;
  action?: string;
};

function messageIdsOf(p: AnyMessagePayload): string[] {
  const ids = Array.isArray(p?.messageIds) ? p.messageIds : p?.messageId ? [p.messageId] : [];
  return ids.filter(Boolean);
}

const sourceFolderOf = (p: AnyMessagePayload) => p?.fromFolder ?? p?.folder ?? '';

/** Destination of a move; undefined when the server decides it (e.g. unarchive). */
function targetFolderOf(p: AnyMessagePayload): string | undefined {
  if (p?.toFolder || p?.targetFolder) return p.toFolder ?? p.targetFolder;
  if (p?.action === 'archive') return 'archive';
  return undefined;
}

/**
 * Moves the mails to `toFolder` in Dexie and shifts the mailbox counts. Without a known
 * destination the mail is dropped locally; the next list fetch of its folder brings it back.
 * Mails not cached here, or already where the event puts them (the tab that made the change
 * gets its own event back), are skipped so the counters are not shifted twice.
 * A mail not cached here can't be placed in the destination's cached list, so that list is marked
 * stale and fetched once the next time it is opened.
 */
async function moveMails(p: AnyMessagePayload, toFolder: string | undefined, mailbox: string | undefined): Promise<void> {
  const ids = [...new Set(messageIdsOf(p))];
  if (ids.length === 0) return;

  // One read for all messages: the current account's copies, its own copy first
  const rows = (await db.mails.where('message_id').anyOf(ids).toArray())
    .filter((m) => airsendDB.ownsMail(m))
    .sort((a, b) => Number(!a.receipient) - Number(!b.receipient));
  const copiesById = new Map<string, typeof rows>();
  for (const row of rows) {
    const copies = copiesById.get(row.message_id as string) ?? [];
    copies.push(row);
    copiesById.set(row.message_id as string, copies);
  }

  const moveKeys: [string, string][] = [];
  const deleteKeys: [string, string][] = [];
  // Count changes summed per folder, applied once per folder
  const deltas = new Map<string, { path: string; total: number; unread: number }>();
  const shift = (path: string, total: number, unread: number) => {
    const d = deltas.get(path.toLowerCase()) ?? { path, total: 0, unread: 0 };
    d.total += total;
    d.unread += unread;
    deltas.set(path.toLowerCase(), d);
  };

  let uncached = false;
  for (const id of ids) {
    const copies = copiesById.get(id);
    if (!copies?.length) {
      uncached = true;
      continue;
    }
    const existing = copies[0];
    const fromFolder = existing.folder ?? sourceFolderOf(p);
    if (toFolder && fromFolder.toLowerCase() === toFolder.toLowerCase()) continue;

    (toFolder ? moveKeys : deleteKeys).push(...copies.map(mailKeyOf));
    const unread = existing.is_read ? 0 : 1;
    shift(fromFolder, -1, -unread);
    if (toFolder) shift(toFolder, 1, unread);
  }

  if (moveKeys.length > 0) {
    await db.mails.bulkUpdate(moveKeys.map((key) => ({ key: key as any, changes: { folder: toFolder } })));
  }
  if (deleteKeys.length > 0) await db.mails.bulkDelete(deleteKeys as any);
  for (const { path, total, unread } of deltas.values()) {
    if (total) await incrementMailboxCount(mailbox, path, 'total_count', total);
    if (unread) await incrementMailboxCount(mailbox, path, 'unread_count', unread);
  }
  // Mail this browser never cached (e.g. a snoozed mail waking up into the inbox): both lists are fetched on
  // their next open, and the one on screen at once (ClientMailCard).
  if (uncached && toFolder) await markCurrentListStale([toFolder, sourceFolderOf(p)]);
}

/** Sets one field on every mail of the event. */
async function setOnMails(p: AnyMessagePayload, changes: Record<string, unknown>): Promise<void> {
  for (const id of messageIdsOf(p)) await airsendDB.updateItem('mails', id, changes as any);
}

// ─── Message Handlers ───

const handleMessageDeleted: EventHandler<AnyMessagePayload> = async (event) => {
  // Soft or hard delete: either way it leaves the list it was in; the trash list is fetched on next open.
  await moveMails(event.payload, undefined, event.mailbox);
  await markCurrentListStale([TRASH_FOLDER]);
};

const handleMessageTrashed: EventHandler<AnyMessagePayload> = async (event) => {
  await moveMails(event.payload, TRASH_FOLDER, event.mailbox);
};

const handleMessageMoved: EventHandler<AnyMessagePayload> = async (event) => {
  const target = targetFolderOf(event.payload);
  await moveMails(event.payload, target, event.mailbox);
  // The server picked the destination (e.g. unarchive): any list may now hold these mails
  if (!target) await markCurrentListStale();
};

/**
 * Mail added to a folder by an IMAP client (APPEND, e.g. its copy in Sent): that folder's list is
 * fetched on its next open, or at once when it is on screen (ClientMailCard). Already cached: nothing to do.
 * An arrival echo waits for the mail's own push first (scheduled, so a replay is not held up): only a mail that
 * still isn't cached then (its push was missed) marks the folder stale.
 */
const handleMessageReceived: EventHandler<AnyMessagePayload> = async (event) => {
  const folder = event.payload?.folder;
  if (!folder) return;
  const id = messageIdsOf(event.payload)[0];
  const markIfMissing = async () => {
    if (id && (await airsendDB.getItemByKey('mails', id))) return;
    await markCurrentListStale([folder]);
  };
  if (isArrivalEcho(event)) {
    setTimeout(() => void markIfMissing().catch(() => { }), ARRIVAL_ECHO_WAIT_MS);
    return;
  }
  await markIfMissing();
};

/**
 * A copy made over IMAP (COPY): a new mail (its own message id) in `toFolder`, the original where it was. The copy
 * counts in the target at once (unread when its original is); the target's list loads it on its next open, or at
 * once when it is on screen (ClientMailCard).
 */
const handleMessageCopied: EventHandler<AnyMessagePayload & { sourceMessageId?: string }> = async (event) => {
  const toFolder = targetFolderOf(event.payload);
  if (!toFolder) return;
  const copyId = messageIdsOf(event.payload)[0];
  if (copyId && (await airsendDB.getItemByKey('mails', copyId))) return;
  const source = event.payload?.sourceMessageId ? await airsendDB.getItemByKey('mails', event.payload.sourceMessageId) : null;
  await incrementMailboxCount(event.mailbox, toFolder, 'total_count', 1);
  if (source && !source.is_read) await incrementMailboxCount(event.mailbox, toFolder, 'unread_count', 1);
  await markCurrentListStale([toFolder]);
};

/**
 * Mail sent from another tab, device or IMAP client: the Sent list is fetched on its next open.
 * The echo of a mail already cached in Sent (e.g. this tab's own send) changes nothing.
 */
const handleMessageSent: EventHandler<AnyMessagePayload> = async (event) => {
  const id = messageIdsOf(event.payload)[0];
  if (id && (await airsendDB.getItemByKey('mails', id))?.folder?.toLowerCase() === 'sent') return;
  await markCurrentListStale(['sent']);
};

const handleMessageSpam: EventHandler<AnyMessagePayload> = async (event) => {
  // "block" also maps to message.spam but leaves the mail where it is.
  if (event.payload?.action === 'block') return;
  await moveMails(event.payload, 'spam', event.mailbox);
};

const handleMessageNotSpam: EventHandler<AnyMessagePayload> = async (event) => {
  if (event.payload?.action === 'unblock') return;
  await moveMails(event.payload, targetFolderOf(event.payload) ?? 'inbox', event.mailbox);
};

// ─── Flag Handlers ───

/**
 * Read/unread: only mails whose state really changes move the unread counter. A cached mail is a list row, a
 * conversation: its unread count moves with its own mail (rowAfterReadEvent). When the event may have changed more of
 * a conversation than this browser can see (mails it never cached, the rest of a conversation still showing unread
 * after a read), the folder's list is marked stale: the list on screen loads it again (ClientMailCard), others on open.
 */
const readState = (isRead: boolean): EventHandler<AnyMessagePayload> => async (event) => {
  const unsettled = new Set<string>();
  let uncached = false;
  for (const id of messageIdsOf(event.payload)) {
    const existing = await airsendDB.getItemByKey('mails', id);
    if (!existing) {
      uncached = true;
      continue;
    }
    const { changes, settled } = rowAfterReadEvent(existing, isRead);
    await airsendDB.updateItem('mails', id, changes as any);
    const folder = existing.folder ?? sourceFolderOf(event.payload);
    if (!settled && folder) unsettled.add(folder);
    if (!!existing.is_read !== isRead) {
      await incrementMailboxCount(event.mailbox, folder, 'unread_count', isRead ? -1 : 1);
    }
  }
  const folder = sourceFolderOf(event.payload);
  if (uncached && folder && (await mailsOtherThanRowMayChange(folder, isRead))) unsettled.add(folder);
  if (unsettled.size > 0) await markCurrentListStale([...unsettled]);
};

/**
 * Whether mails of `folder` this browser never cached (older mails of a conversation: a row is its newest) can change
 * how a cached row shows. A read can only clear a row that shows unread while its own mail is read; an unread can
 * turn any read row bold.
 */
async function mailsOtherThanRowMayChange(folder: string, isRead: boolean): Promise<boolean> {
  const account = airsendDB.getMailAccount();
  if (!account) return false;
  const path = folder.toLowerCase();
  const row = await db.mails
    .where('receipient').equalsIgnoreCase(account)
    .filter((m) => (m.folder ?? '').toLowerCase() === path && (isRead ? !!m.is_read && isThreadUnread(m) : !isThreadUnread(m)))
    .first()
    .catch(() => undefined);
  return !!row;
}

const handleFlagsRead = readState(true);
const handleFlagsUnread = readState(false);

const handleFlagsStarred: EventHandler<AnyMessagePayload> = (event) => setOnMails(event.payload, { is_starred: true });
const handleFlagsUnstarred: EventHandler<AnyMessagePayload> = (event) => setOnMails(event.payload, { is_starred: false });
const handleFlagsAnswered: EventHandler<AnyMessagePayload> = (event) => setOnMails(event.payload, { is_replied: true });
const handleFlagsForwarded: EventHandler<AnyMessagePayload> = (event) => setOnMails(event.payload, { is_forwarded: true });

/** pin/unpin/importance/unimportance all arrive as message.flags.important; the action tells them apart. */
const handleFlagsImportant: EventHandler<AnyMessagePayload> = (event) => {
  const changes: Record<string, Record<string, boolean>> = {
    pin: { is_pinned: true },
    unpin: { is_pinned: false },
    unimportance: { is_important: false },
  };
  return setOnMails(event.payload, changes[event.payload?.action ?? ''] ?? { is_important: true });
};

// ─── Draft Handlers ───

const handleDraftCreated: EventHandler<DraftPayload> = async (event) => {
  const { payload } = event;
  await airsendDB.putItem('mails', {
    message_id: payload.messageId,
    folder: 'Drafts',
    uid: payload.uid ? String(payload.uid) : undefined,
    subject: payload.subject ?? '',
    plain_text: payload.content ?? '',
    receipients: payload.to?.map((t) => t.address) ?? [],
  });
};

const handleDraftUpdated: EventHandler<DraftPayload> = async (event) => {
  const { payload } = event;
  const updates: Record<string, unknown> = {};
  if (payload.subject !== undefined) updates.subject = payload.subject;
  if (payload.content !== undefined) updates.plain_text = payload.content;
  if (payload.to !== undefined) updates.receipients = payload.to.map((t) => t.address);
  await airsendDB.updateItem('mails', payload.messageId, updates);
};

const handleDraftDeleted: EventHandler<DraftPayload> = async (event) => {
  await airsendDB.deleteItem('mails', event.payload.messageId);
};

// ─── Folder Handlers ───

// A folder was created, renamed or deleted (here, in another tab or by an IMAP client): the server
// pushed a change of the folder list, so the list is fetched into IndexedDB (the sidebar reads it live).
// Not awaited: the events of a replay share the one request that is running.
const resyncFolderList: EventHandler<FolderCreatedPayload | FolderRenamedPayload> = async (event) => {
  const viewer = airsendDB.getMailAccount();
  if (syncEventCountsApply(event.mailbox, viewer)) void syncFolderLabels(viewer);
};

const handleFolderCreated = resyncFolderList;

/** A deleted folder's mails went to the trash (each also comes as its own event): the trash list loads again. */
const handleFolderDeleted: EventHandler<FolderCreatedPayload> = async (event) => {
  await resyncFolderList(event);
  await markCurrentListStale([TRASH_FOLDER]);
};

/**
 * A renamed folder's mails moved to its new path on the server (the database repoints them): the cached ones follow,
 * so the folder opens with its mails under the new name. IMAP names the old path; the web's own event does not.
 */
const handleFolderRenamed: EventHandler<FolderRenamedPayload & { oldName?: string; newName?: string }> = async (event) => {
  await resyncFolderList(event);
  const oldPath = String(event.payload?.oldName ?? '').toLowerCase();
  const newPath = String(event.payload?.newName ?? '').toLowerCase();
  if (!oldPath || !newPath || oldPath === newPath) return;
  await db.mails
    .filter((m) => (m.folder ?? '').toLowerCase() === oldPath && airsendDB.ownsMail(m))
    .modify((m) => { m.folder = newPath; })
    .catch(() => { });
  await markCurrentListStale([newPath]);
};

const handleFolderEmptied: EventHandler<FolderEmptiedPayload> = async (event) => {
  const { payload } = event;
  // Delete all mails in that folder (mail records carry `folder`; case differs between sources)
  const folder = (payload.folderName ?? '').toLowerCase();
  await db.mails.filter((m) => (m.folder ?? '').toLowerCase() === folder && airsendDB.ownsMail(m)).delete();
  const viewer = airsendDB.getMailAccount();
  if (!syncEventCountsApply(event.mailbox, viewer)) return;
  await modifyFolderRows(payload.folderName, (mailbox) => { mailbox.total_count = 0; mailbox.unread_count = 0; mailbox.read_count = 0; }, viewer);
};

// ─── Label Handlers ───

const handleLabelAdded: EventHandler<LabelPayload> = async (event) => {
  const { payload } = event;
  const mail = await airsendDB.getItemByKey('mails', payload.messageId);
  if (mail) {
    const tags = [...(mail.tags ?? [])];
    if (!tags.includes(payload.label)) {
      tags.push(payload.label);
      await airsendDB.updateItem('mails', payload.messageId, { tags });
    }
  }
};

const handleLabelRemoved: EventHandler<LabelPayload> = async (event) => {
  const { payload } = event;
  const mail = await airsendDB.getItemByKey('mails', payload.messageId);
  if (mail) {
    const tags = (mail.tags ?? []).filter((t) => t !== payload.label);
    await airsendDB.updateItem('mails', payload.messageId, { tags });
  }
};

// ─── Handler Registry ───

export const eventHandlerMap: Partial<Record<BridgeEvent, EventHandler<any>>> = {
  // New inbound mail itself comes by the custom @@NEW_MAIL_RECEIVED socket.
  // MESSAGE_RECEIVED (IMAP APPEND) / MESSAGE_SENT: mark the folder stale; a tab showing it
  // refetches it at once (ClientMailCard).
  [BridgeEvent.MESSAGE_RECEIVED]: handleMessageReceived,
  [BridgeEvent.MESSAGE_SENT]: handleMessageSent,
  [BridgeEvent.MESSAGE_DELETED]: handleMessageDeleted,
  [BridgeEvent.MESSAGE_TRASHED]: handleMessageTrashed,
  [BridgeEvent.MESSAGE_MOVED]: handleMessageMoved,
  [BridgeEvent.MESSAGE_COPIED]: handleMessageCopied,
  [BridgeEvent.MESSAGE_SPAM]: handleMessageSpam,
  [BridgeEvent.MESSAGE_NOT_SPAM]: handleMessageNotSpam,
  [BridgeEvent.MESSAGE_BOUNCED]: handleMessageDeleted, // remove bounced

  [BridgeEvent.FLAGS_READ]: handleFlagsRead,
  [BridgeEvent.FLAGS_UNREAD]: handleFlagsUnread,
  [BridgeEvent.FLAGS_STARRED]: handleFlagsStarred,
  [BridgeEvent.FLAGS_UNSTARRED]: handleFlagsUnstarred,
  [BridgeEvent.FLAGS_ANSWERED]: handleFlagsAnswered,
  [BridgeEvent.FLAGS_FORWARDED]: handleFlagsForwarded,
  [BridgeEvent.FLAGS_IMPORTANT]: handleFlagsImportant,

  [BridgeEvent.DRAFT_CREATED]: handleDraftCreated,
  [BridgeEvent.DRAFT_UPDATED]: handleDraftUpdated,
  [BridgeEvent.DRAFT_DELETED]: handleDraftDeleted,

  [BridgeEvent.FOLDER_CREATED]: handleFolderCreated,
  [BridgeEvent.FOLDER_DELETED]: handleFolderDeleted,
  [BridgeEvent.FOLDER_RENAMED]: handleFolderRenamed,
  [BridgeEvent.FOLDER_EMPTIED]: handleFolderEmptied,

  [BridgeEvent.LABEL_ADDED]: handleLabelAdded,
  [BridgeEvent.LABEL_REMOVED]: handleLabelRemoved,
};
