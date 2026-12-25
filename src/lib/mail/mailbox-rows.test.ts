import assert from "node:assert/strict";
import { compareById, droppedIds, ownedMailboxRow, sortById, splitMailboxRows, toMailboxRows, withLocalRows } from "./mailbox-rows";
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

console.log("mailbox-rows: all cases passed");
