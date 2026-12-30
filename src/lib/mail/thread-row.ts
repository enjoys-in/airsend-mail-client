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
