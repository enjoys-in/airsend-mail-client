// A row of the mail list is a conversation: its newest mail, with the counts the server adds to it (GET /get-mails:
// thread_count, unread_count of the conversation in that folder). No app imports: tested on its own.

export interface ThreadRowFields {
  is_read?: boolean | null;
  thread_count?: number | null;
  unread_count?: number | null;
}

/** Unread when any mail of the conversation is; a row without counts (just arrived) by its own state. */
export function isThreadUnread(row: ThreadRowFields): boolean {
  const unread = Number(row.unread_count);
  if (row.unread_count != null && Number.isFinite(unread)) return unread > 0;
  return !row.is_read;
}

/** How many mails the conversation has, when there is more than one (shown next to the sender), else null. */
export function threadCountLabel(row: ThreadRowFields): number | null {
  const count = Number(row.thread_count);
  return Number.isFinite(count) && count > 1 ? count : null;
}

/**
 * The counts of a conversation's row once `incoming` arrives in it: one more mail, one more unread unless it is
 * read. `previous` is the row it replaces (null: a new conversation, or none cached).
 */
export function countsAfterArrival(previous: ThreadRowFields | null | undefined, incoming: { is_read?: boolean | null }): Required<Pick<ThreadRowFields, "thread_count" | "unread_count">> {
  const count = Number(previous?.thread_count);
  const before = Number.isFinite(count) && count > 0 ? count : previous ? 1 : 0;
  const unreadBefore = previous ? (isThreadUnread(previous) ? Math.max(1, Number(previous.unread_count) || 1) : 0) : 0;
  return { thread_count: before + 1, unread_count: unreadBefore + (incoming.is_read ? 0 : 1) };
}

/** A row once every mail of its conversation in the folder is read (the folder's "Mark all as read"). */
export function readThreadRow(): Required<Pick<ThreadRowFields, "is_read" | "unread_count">> {
  return { is_read: true, unread_count: 0 };
}

/**
 * A row's read state after an event from another tab or device (or the server's echo of this tab's own action) that
 * reads or unreads the row's own mail. Its conversation's unread count moves by that one mail; `settled` is false when
 * the row still shows unread after a read, as other mails of the conversation (not cached here) may have been read by
 * the same event: the folder's list is then loaded again.
 */
export function rowAfterReadEvent(row: ThreadRowFields, isRead: boolean): { changes: ThreadRowFields; settled: boolean } {
  const unread = Number(row.unread_count);
  if (row.unread_count == null || !Number.isFinite(unread)) return { changes: { is_read: isRead }, settled: true };
  const wasRead = !!row.is_read;
  const next = isRead ? (wasRead ? unread : Math.max(0, unread - 1)) : wasRead ? unread + 1 : Math.max(1, unread);
  return { changes: { is_read: isRead, unread_count: next }, settled: !isRead || next === 0 };
}

/**
 * Cached rows a page-1 load leaves behind that still show unread although the server counts no unread mail in the
 * folder (`folderUnread` 0): older conversations the load did not send, kept from earlier pages, which were never
 * told. Only rows older than the page's oldest (`olderThan`): mail still in the server's stream and mail that came
 * after the load are always newer, on page 1. Any other count (or none): nothing, the rows are not known to be read.
 */
export function rowsReadByFolderCount<T extends ThreadRowFields>(
  rows: T[],
  folderUnread: number | null | undefined,
  olderThan: number,
  timeOf: (row: T) => number,
): T[] {
  if (folderUnread == null || Number(folderUnread) !== 0) return [];
  return rows.filter((row) => timeOf(row) < olderThan && isThreadUnread(row));
}
