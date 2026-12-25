import assert from "node:assert/strict";
import { compareById, sortById } from "./mailbox-rows";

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

console.log("mailbox-rows: all cases passed");
