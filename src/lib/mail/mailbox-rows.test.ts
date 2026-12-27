import assert from "node:assert/strict";
import {
  changedFolders,
  sameCounts,
  compareById,
  droppedIds,
  folderRowsTarget,
  ownedMailboxRow,
  sharedRowsToDrop,
  sortById,
  splitMailboxRows,
  syncEventCountsApply,
  syncEventMailbox,
  toMailboxRows,
  toSharedItems,
  toSharedRows,
  withLocalRows,
  type SharedMailboxApiItem,
} from "./mailbox-rows";
import type { MailBoxListAPIResponse } from "@/lib/types/MailBoxListResponse.interface";

// ─── Order: by server id, never by title ───

// The folder API answers by title; the sidebar shows them by id (creation order)
const byTitle = [
  { id: 6, title: "Archive" },
  { id: 4, title: "Deleted" },
  { id: 3, title: "Drafts" },
  { id: 1, title: "Inbox" },
  { id: 2, title: "Sent" },
  { id: 7, title: "Snoozed" },
  { id: 5, title: "Spam" },
];
assert.deepEqual(sortById(byTitle).map((r) => r.title), ["Inbox", "Sent", "Drafts", "Deleted", "Spam", "Archive", "Snoozed"]);
// the input is not changed
assert.equal(byTitle[0].title, "Archive");
// numeric, not string, order (10 after 9); string ids from the API count as numbers
assert.deepEqual(sortById([{ id: 10 }, { id: "9" }, { id: 2 }]).map((r) => Number(r.id)), [2, 9, 10]);
// rows without an id (a folder created on this device) go last, in the order they were added
assert.deepEqual(
  sortById([{ id: undefined, t: "b" }, { id: 3, t: "x" }, { id: null, t: "c" }, { id: 1, t: "y" }]).map((r) => r.t),
  ["y", "x", "b", "c"],
);
// the same list in any order sorts the same (stable sequence)
const shuffled = [...byTitle].reverse();
assert.deepEqual(sortById(shuffled), sortById(byTitle));
assert.equal(compareById({ id: 1 }, { id: 1 }), 0);
assert.deepEqual(sortById(undefined), []);

// ─── 2.9 upgrade: rows get the account that owned the table ───

// a row stored before 2.9 gets the owner named by "mailboxes::owner" (lowercase), the rest of it unchanged
assert.deepEqual(ownedMailboxRow({ id: 1, path: "INBOX" }, " Me@X.com "), { id: 1, path: "INBOX", account: "me@x.com" });
// a row that already has an account keeps it
assert.deepEqual(ownedMailboxRow({ id: 2, account: "other@x.com" }, "me@x.com"), { id: 2, account: "other@x.com" });
// no owner known: the row is dropped (refilled by the account's next sync)
assert.equal(ownedMailboxRow({ id: 3 }, undefined), null);
assert.equal(ownedMailboxRow({ id: 3, account: "" }, ""), null);

// ─── API rows → stored rows ───

const api = (id: number | undefined, type: string, title: string) => ({ id, type, title, path: title.toLowerCase() }) as unknown as MailBoxListAPIResponse;
const stored = toMailboxRows("Me@X.com", [api(2, "MAILBOX", "Sent"), api(undefined, "FOLDER", "Local"), api(1, "MAILBOX", "Inbox")]);
assert.deepEqual(stored.map((r) => [r.id, r.account]), [[2, "me@x.com"], [1, "me@x.com"]]);
// folders the API no longer lists leave the table
assert.deepEqual(droppedIds([{ id: 1 }, { id: 2 }, { id: 9 }], [{ id: 2 }, { id: 1 }]), [9]);
assert.deepEqual(droppedIds([], [{ id: 1 }]), []);

// ─── The three sidebar lists ───

const split = splitMailboxRows([api(12, "FOLDER", "Work"), api(3, "MAILBOX", "Drafts"), api(20, "LABEL", "Red"), api(1, "MAILBOX", "Inbox"), api(11, "FOLDER", "Bills")]);
assert.deepEqual(split.mailboxes.map((r) => r.title), ["Inbox", "Drafts"]);
assert.deepEqual(split.folders.map((r) => r.title), ["Bills", "Work"]);
assert.deepEqual(split.labels.map((r) => r.title), ["Red"]);
// a folder made on this device (no id yet) stays after the stored ones when the rows change
assert.deepEqual(
  withLocalRows([{ id: 1, t: "a" }, { id: 2, t: "b" }], [{ id: 1, t: "old" }, { id: undefined, t: "new" }]).map((r) => r.t),
  ["a", "b", "new"],
);
assert.deepEqual(withLocalRows([{ id: 1 }], null), [{ id: 1 }]);

// ─── Shared mailboxes ───

const folder = (id: number, title: string, unread = 0, total = 0) => ({ id, title, path: title.toLowerCase(), unread_count: unread, total_count: total });
const answer: SharedMailboxApiItem[] = [
  {
    id: "share-b", owner_email: "Team@X.com", name: "Team", role: "send_as", scope_type: "mailbox", folder_ids: null,
    // the API lists folders system first, then by title: stored and shown by id
    folders: [folder(30, "Spam"), folder(10, "Inbox", 2, 5), folder(12, "Drafts", 0, 1)],
    token: "secret",
  } as SharedMailboxApiItem & { token: string },
  { id: "share-a", owner_email: "sales@x.com", name: "Sales", role: "read", scope_type: "folders", folder_ids: [20], folders: [folder(20, "Inbox", 1, 1)] },
  // listed twice: the first entry wins
  { id: "share-c", owner_email: "team@x.com", name: "Dup", role: "read", folders: [] },
];
const rows = toSharedRows("Me@X.com", answer, 1000);
// one row per mailbox, keyed [viewer+email] (lowercase), in the API's order
assert.deepEqual(rows.mailboxes.map((m) => [m.viewer, m.email, m.position, m.role]), [["me@x.com", "team@x.com", 0, "send_as"], ["me@x.com", "sales@x.com", 1, "read"]]);
assert.equal(rows.mailboxes[0].synced_at, 1000);
assert.equal(rows.mailboxes[0].shared_by, null);
assert.equal(rows.mailboxes[0].shared_by_name, null);
// who shared it, as the API lists it (shared_by / shared_by_name)
const sharedBy = toSharedRows("me@x.com", [{ owner_email: "team@x.com", shared_by: "Boss@X.com", shared_by_name: " The Boss " }], 0).mailboxes[0];
assert.deepEqual([sharedBy.shared_by, sharedBy.shared_by_name], ["boss@x.com", "The Boss"]);
assert.deepEqual(rows.mailboxes[1].folder_ids, [20]);
// folder rows keyed [viewer+mailbox+id], with read_count like the account's own folders
assert.deepEqual(rows.folders.map((f) => [f.viewer, f.mailbox, f.id, f.read_count]), [
  ["me@x.com", "team@x.com", 30, 0], ["me@x.com", "team@x.com", 10, 3], ["me@x.com", "team@x.com", 12, 1], ["me@x.com", "sales@x.com", 20, 0],
]);
// only the known metadata is stored, never another field of the answer (a token)
assert.ok(!("token" in rows.mailboxes[0]));
assert.ok(!JSON.stringify(rows).includes("secret"));
// an unknown role is stored as the least one
assert.equal(toSharedRows("me@x.com", [{ owner_email: "a@x.com", role: "owner" as never }], 0).mailboxes[0].role, "read");

// The lists the sidebar reads: mailboxes in their stored order, folders by id, unread summed
const items = toSharedItems([...rows.mailboxes].reverse(), rows.folders);
assert.deepEqual(items.map((m) => m.owner_email), ["team@x.com", "sales@x.com"]);
assert.deepEqual(items[0].folders.map((f) => f.title), ["Inbox", "Drafts", "Spam"]);
assert.equal(items[0].unread_count, 2);
assert.equal(items[0].id, "share-b");
assert.deepEqual([items[0].shared_by, items[0].shared_by_name], [null, null]);
assert.equal(toSharedItems([sharedBy], [])[0].shared_by_name, "The Boss");

// Unshare cleanup: a mailbox no longer listed goes with all its folders; a folder no longer listed goes
const storedShared = { mailboxes: rows.mailboxes, folders: rows.folders };
const after = toSharedRows("me@x.com", [{ ...answer[0], folders: [folder(10, "Inbox"), folder(12, "Drafts")] }], 2000);
const drop = sharedRowsToDrop(storedShared, after, "Me@X.com");
assert.deepEqual(drop.mailboxes, ["sales@x.com"]);
assert.deepEqual(drop.folders, [["me@x.com", "team@x.com", 30], ["me@x.com", "sales@x.com", 20]]);
// nothing changed: nothing is dropped; nothing stored (first sync): nothing is dropped
assert.deepEqual(sharedRowsToDrop(storedShared, rows, "me@x.com"), { mailboxes: [], folders: [] });
assert.deepEqual(sharedRowsToDrop({ mailboxes: [], folders: [] }, rows, "me@x.com"), { mailboxes: [], folders: [] });
// everything unshared: every row goes
assert.deepEqual(sharedRowsToDrop(storedShared, { mailboxes: [], folders: [] }, "me@x.com").mailboxes, ["team@x.com", "sales@x.com"]);

// ─── A shared mailbox's events never change the account's own folder counts ───

const viewer = "Me@X.com";
// count writes of another mailbox go to that shared mailbox's rows, never the own rows of the same path
assert.deepEqual(folderRowsTarget("me@x.com", viewer), { kind: "own" });
assert.deepEqual(folderRowsTarget("Team@X.com", viewer), { kind: "shared", mailbox: "team@x.com" });
assert.deepEqual(folderRowsTarget("", viewer), { kind: "none" });
assert.deepEqual(folderRowsTarget("me@x.com", ""), { kind: "none" });

// socket sync events: a replayed event names its stream's mailbox (userId); a live one goes to the room this socket
// registered, so it is about that mailbox
assert.equal(syncEventMailbox({ userId: "Team@X.com" }, "me@x.com"), "team@x.com");
assert.equal(syncEventMailbox({}, "Me@X.com"), "me@x.com");
assert.equal(syncEventMailbox({ userId: 42 }, "me@x.com"), "me@x.com");
assert.equal(syncEventMailbox(null, null), "");

// Simulate the handlers' count step (event-handlers.ts incrementMailboxCount) on own rows
const ownInbox = { path: "INBOX", unread_count: 3 };
const applyUnreadEvent = (event: { userId?: string }, registered: string, delta: number) => {
  if (syncEventCountsApply(syncEventMailbox(event, registered), viewer)) ownInbox.unread_count += delta;
};
applyUnreadEvent({ userId: "team@x.com" }, "me@x.com", +1); // a shared mailbox's replayed event
applyUnreadEvent({}, "team@x.com", +1); // a live event in a shared mailbox's room
applyUnreadEvent({ userId: "old@x.com" }, "me@x.com", +1); // a replayed event of another account's stream
assert.equal(ownInbox.unread_count, 3);
// the account's own events still count
applyUnreadEvent({}, "me@x.com", +1);
applyUnreadEvent({ userId: "ME@x.com" }, "me@x.com", -2);
assert.equal(ownInbox.unread_count, 2);
// no account on screen: nothing changes
assert.equal(syncEventCountsApply("me@x.com", ""), false);

// ─── Refresh / Sync all: only folders whose counts differ are loaded again ───
assert.equal(sameCounts({ total_count: 12, unread_count: 3 }, { total_count: 12, unread_count: 3 }), true);
assert.equal(sameCounts({ total_count: "12", unread_count: null }, { total_count: 12, unread_count: 0 }), true);
assert.equal(sameCounts({ total_count: 12, unread_count: 3 }, { total_count: 13, unread_count: 3 }), false);
assert.equal(sameCounts({ total_count: 12, unread_count: 3 }, { total_count: 12, unread_count: 2 }), false);
assert.equal(sameCounts(undefined, { total_count: 0, unread_count: 0 }), false);
assert.deepEqual(
  changedFolders(
    [{ path: "INBOX", total_count: 5, unread_count: 1 }, { path: "sent", total_count: 2, unread_count: 0 }],
    [{ path: "inbox", total_count: 5, unread_count: 1 }, { path: "sent", total_count: 3, unread_count: 0 }, { path: "new", total_count: 0, unread_count: 0 }],
  ),
  ["sent", "new"],
);

console.log("mailbox-rows: all cases passed");
