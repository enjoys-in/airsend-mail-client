// Run: node_modules/.bin/jiti src/lib/mail/thread-row.test.ts
import assert from "node:assert/strict";
import { isThreadUnread, readThreadRow, rowAfterReadEvent, rowsReadByFolderCount } from "./thread-row";

// ── The folder's "Mark all as read": a conversation row is bold by its unread_count, so that goes to 0 with is_read ──
const sentRow = { is_read: true, thread_count: 2, unread_count: 2 };
assert.equal(isThreadUnread(sentRow), true, "is_read alone does not clear a conversation row");
const marked = { ...sentRow, ...readThreadRow() };
assert.equal(isThreadUnread(marked), false, "read once marked");
assert.equal(isThreadUnread({ ...readThreadRow() }), false, "a row without counts too");

// ── Read state from another tab or device: the row's own mail moves its conversation's count by one ──
// the newest mail read, nothing else unread in the conversation: settled
assert.deepEqual(rowAfterReadEvent({ is_read: false, unread_count: 1 }, true), { changes: { is_read: true, unread_count: 0 }, settled: true });
// the newest read, two more unread: still bold, and the same event may have read those too: load the list again
assert.deepEqual(rowAfterReadEvent({ is_read: false, unread_count: 3 }, true), { changes: { is_read: true, unread_count: 2 }, settled: false });
// already read (the echo of this tab's own read): unchanged
assert.deepEqual(rowAfterReadEvent({ is_read: true, unread_count: 0 }, true), { changes: { is_read: true, unread_count: 0 }, settled: true });
// read itself, but an older mail unread: the event (naming only the row) leaves it bold and unsure
assert.deepEqual(rowAfterReadEvent({ is_read: true, unread_count: 1 }, true), { changes: { is_read: true, unread_count: 1 }, settled: false });
// unread: one more unread mail; bold either way
assert.deepEqual(rowAfterReadEvent({ is_read: true, unread_count: 0 }, false), { changes: { is_read: false, unread_count: 1 }, settled: true });
assert.deepEqual(rowAfterReadEvent({ is_read: false, unread_count: 2 }, false), { changes: { is_read: false, unread_count: 2 }, settled: true });
// a row without counts (just arrived): its own state only
assert.deepEqual(rowAfterReadEvent({ is_read: false }, true), { changes: { is_read: true }, settled: true });
assert.deepEqual(rowAfterReadEvent({ is_read: false, unread_count: null }, true), { changes: { is_read: true }, settled: true });

// ── A page-1 load heals older cached rows only when the server counts no unread mail in the folder ──
type Row = { id: string; t: number; is_read?: boolean; unread_count?: number | null };
const rows: Row[] = [
  { id: "old-stuck", t: 10, is_read: true, unread_count: 2 }, // left by the old "Mark all as read"
  { id: "old-unread", t: 20, is_read: false },
  { id: "old-read", t: 30, is_read: true, unread_count: 0 },
  { id: "new-arrival", t: 500, is_read: false }, // came by socket after the load: newer than the page
];
const timeOf = (r: Row) => r.t;
assert.deepEqual(rowsReadByFolderCount(rows, 0, 100, timeOf).map((r) => r.id), ["old-stuck", "old-unread"]);
assert.deepEqual(rowsReadByFolderCount(rows, 3, 100, timeOf), [], "unread mail on the server: nothing is known to be read");
assert.deepEqual(rowsReadByFolderCount(rows, undefined, 100, timeOf), [], "no count (an older server): nothing");
assert.deepEqual(rowsReadByFolderCount(rows, null, 100, timeOf), []);
assert.deepEqual(rowsReadByFolderCount(rows, 0, -Infinity, timeOf), [], "an empty page: nothing is older than it");

console.log("thread-row.test: ok");
