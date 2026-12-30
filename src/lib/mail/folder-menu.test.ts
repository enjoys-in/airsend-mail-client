import assert from "node:assert/strict";
import { countShown, folderColorOf, folderMenuState, folderSummary, folderTree, readCountDisplay, readFolderColorOptions, shareAccess, countDisplayKey, folderTint } from "./folder-menu";

// readCountDisplay: unknown values fall back to auto
assert.equal(readCountDisplay("total"), "total");
assert.equal(readCountDisplay("bogus"), "auto");
assert.equal(readCountDisplay(undefined), "auto");

// countShown
const some = { unread_count: 3, total_count: 10 };
const allRead = { unread_count: 0, total_count: 10 };
assert.deepEqual(countShown(some, "auto"), { count: 3, unread: true });
assert.deepEqual(countShown(allRead, "auto"), { count: 10, unread: false });
assert.deepEqual(countShown(some, "unread"), { count: 3, unread: true });
assert.deepEqual(countShown(allRead, "unread"), { count: 0, unread: false });
assert.deepEqual(countShown(some, "total"), { count: 10, unread: false });
assert.deepEqual(countShown(some, "none"), { count: 0, unread: false });
assert.deepEqual(countShown({}, "auto"), { count: 0, unread: false });

// folderSummary
assert.equal(folderSummary({ total_count: 1, unread_count: 1 }), "1 item (1 unread)");
assert.equal(folderSummary({ total_count: 5, unread_count: 0 }), "5 items");
assert.equal(folderSummary({}), "0 items");

// folderTree: children right under their parent, siblings in input order
const rows = [
  { id: 1, title: "Work" },
  { id: 2, title: "Home" },
  { id: 3, title: "Clients", parent_id: 1 },
  { id: 4, title: "Acme", parent_id: 3 },
  { id: 5, title: "Old", parent_id: 1 },
  { id: 6, title: "Orphan", parent_id: 99 },
];
assert.deepEqual(
  folderTree(rows).map((r) => [r.item.title, r.depth]),
  [["Work", 0], ["Clients", 1], ["Acme", 2], ["Old", 1], ["Home", 0], ["Orphan", 0]],
);
// A parent loop never drops a folder or recurses forever
const loop = [
  { id: 1, title: "A", parent_id: 2 },
  { id: 2, title: "B", parent_id: 1 },
  { id: 3, title: "Self", parent_id: 3 },
];
const tree = folderTree(loop);
assert.equal(tree.length, 3);
assert.deepEqual(new Set(tree.map((r) => r.item.title)), new Set(["A", "B", "Self"]));
// Rows without an id (made on this device, not saved) stay at the top level
assert.deepEqual(folderTree([{ title: "Local" } as { id?: number; title: string }]).map((r) => r.depth), [0]);

// folderMenuState
const inbox = folderMenuState("mailbox", { total: 4, unread: 2 });
assert.equal(inbox.rename, false);
assert.equal(inbox.remove, false);
assert.equal(inbox.createSubfolder, false);
assert.equal(inbox.color, true);
assert.equal(inbox.empty, true);
assert.equal(inbox.markAllRead, true);
const parent = folderMenuState("folder", { hasChildren: true, total: 0, unread: 0 });
assert.equal(parent.remove, false);
assert.equal(parent.createSubfolder, true);
assert.equal(parent.empty, false);
assert.equal(parent.markAllRead, false);
const leaf = folderMenuState("folder", { total: 2 });
assert.equal(leaf.remove, true);
assert.equal(leaf.rename, true);
const label = folderMenuState("label", { total: 3, unread: 3 });
assert.equal(label.empty, false);
assert.equal(label.markAllRead, false);
assert.equal(label.createSubfolder, false);
assert.equal(label.rename, true);

// shareAccess: read state for every role; mail deletes from manage up; folder edits only on a whole-mailbox share
assert.deepEqual(shareAccess("read", "mailbox"), { canManage: false, canEditFolders: false });
assert.deepEqual(shareAccess("manage", "mailbox"), { canManage: true, canEditFolders: true });
assert.deepEqual(shareAccess("send_as", "mailbox"), { canManage: true, canEditFolders: true });
assert.deepEqual(shareAccess("manage", "folders"), { canManage: true, canEditFolders: false });
assert.deepEqual(shareAccess(undefined, undefined), { canManage: false, canEditFolders: false });

// folderMenuState with a share's access
const readOnly = folderMenuState("folder", { total: 5, unread: 2, access: shareAccess("read", "mailbox") });
assert.equal(readOnly.markAllRead, true);
assert.equal(readOnly.empty, false);
assert.equal(readOnly.rename, false);
assert.equal(readOnly.remove, false);
assert.equal(readOnly.createSubfolder, false);
assert.equal(readOnly.color, false);
const scoped = folderMenuState("folder", { total: 5, unread: 2, access: shareAccess("manage", "folders") });
assert.equal(scoped.empty, true);
assert.equal(scoped.rename, false);
// folderColorOf: off, own, inherited from the nearest colored parent
{
  const rows = [
    { id: 1, parent_id: null, color: "#3b82f6" },
    { id: 2, parent_id: 1, color: "#000000" },
    { id: 3, parent_id: 2, color: null },
    { id: 4, parent_id: null, color: null },
  ];
  const on = { use: true, inherit: true };
  assert.equal(folderColorOf(rows[0], rows, on), "#3b82f6");
  assert.equal(folderColorOf(rows[2], rows, on), "#3b82f6", "grandparent's color");
  assert.equal(folderColorOf(rows[2], rows, { use: true, inherit: false }), undefined);
  assert.equal(folderColorOf(rows[0], rows, { use: false, inherit: true }), undefined);
  assert.equal(folderColorOf(rows[3], rows, on), undefined);
  assert.deepEqual(readFolderColorOptions(undefined), on, "on when unset");
  assert.deepEqual(readFolderColorOptions({ use_folder_colors: false }), { use: false, inherit: true });
}

const managed = folderMenuState("folder", { total: 5, access: shareAccess("manage", "mailbox") });
assert.equal(managed.rename, true);
assert.equal(managed.remove, true);

// countDisplayKey: own folders by path, shared ones under their mailbox
assert.equal(countDisplayKey("Inbox"), "inbox");
assert.equal(countDisplayKey("Inbox", "Team@X.com "), "team@x.com/inbox");

// folderTint: a chosen #RRGGBB; the column default black and anything else mean no color
assert.equal(folderTint("#3b82f6"), "#3b82f6");
assert.equal(folderTint("#000000"), undefined);
assert.equal(folderTint("bg-purple-500"), undefined);
assert.equal(folderTint(null), undefined);

console.log("folder-menu.test: ok");
