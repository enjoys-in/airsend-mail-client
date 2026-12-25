import assert from "node:assert/strict";
// Relative imports: run with node_modules/.bin/jiti.exe src/lib/mail/mailbox-aliases.test.ts
import {
  canonicalFolderRoute,
  canonicalMailboxPath,
  canonicalSystemPath,
  isAliasFolder,
  mailboxTitle,
  MAILBOX_ALIASES,
  reservedMailboxMessage,
  systemMailboxLabel,
  withoutAliasFolders,
} from "./mailbox-aliases";
import { splitMailboxRows, toSharedItems, type SharedMailboxFolderRow, type SharedMailboxRow } from "./mailbox-rows";
import { MailLablesType, type MailBoxListAPIResponse } from "../types/MailBoxListResponse.interface";

// ─── The resolver: the API's and the IMAP server's list ───

for (const n of ["Trash", "trash", " Deleted ", "Deleted Items", "DELETED MESSAGES", "Bin", "Recycle Bin"]) assert.equal(canonicalSystemPath(n), "deleted", n);
for (const n of ["Spam", "Junk", "Junk E-mail", "junk email", "Junk Mail", "Bulk", "Bulk Mail"]) assert.equal(canonicalSystemPath(n), "spam", n);
for (const n of ["Sent", "Sent Items", "sent mail", "Sent Messages"]) assert.equal(canonicalSystemPath(n), "sent", n);
for (const n of ["Drafts", "draft"]) assert.equal(canonicalSystemPath(n), "drafts", n);
for (const n of ["work", "Trash 2", "deleted-items", "", null, undefined]) assert.equal(canonicalSystemPath(n), null, String(n));
for (const [path, names] of Object.entries(MAILBOX_ALIASES)) {
  assert.equal(names[0], path);
  for (const n of names) assert.equal(canonicalSystemPath(n), path);
}

assert.equal(canonicalMailboxPath("trash"), "deleted");
assert.equal(canonicalMailboxPath("Junk"), "spam");
assert.equal(canonicalMailboxPath("sent items"), "sent");
assert.equal(canonicalMailboxPath("Work"), "Work", "other paths kept as they are");
assert.equal(canonicalMailboxPath(undefined), undefined);

// ─── One name per mailbox ───

assert.equal(systemMailboxLabel("deleted"), "Trash");
assert.equal(systemMailboxLabel("spam"), "Spam");
assert.equal(systemMailboxLabel("sent"), "Sent");
assert.equal(systemMailboxLabel("trash"), null, "an alias path is not the mailbox's own");
assert.equal(systemMailboxLabel("work"), null);
assert.equal(mailboxTitle({ path: "deleted", title: "Deleted" }), "Trash");
assert.equal(mailboxTitle({ path: "work", title: "Work" }), "Work");
assert.equal(mailboxTitle({ path: "receipts", title: "" }), "receipts");
assert.equal(reservedMailboxMessage(" Trash "), "“Trash” is the Trash mailbox; use that");
assert.equal(reservedMailboxMessage("Junk E-mail"), "“Junk E-mail” is the Spam mailbox; use that");
assert.equal(reservedMailboxMessage("Projects"), null);

// ─── Routes: /v2/u/mail/trash is the deleted view, /junk the spam view ───

assert.equal(canonicalFolderRoute("trash"), "deleted");
assert.equal(canonicalFolderRoute("junk"), "spam");
assert.equal(canonicalFolderRoute("Sent%20Items"), "sent");
assert.equal(canonicalFolderRoute("INBOX"), "inbox");
assert.equal(canonicalFolderRoute("deleted"), null, "already canonical");
assert.equal(canonicalFolderRoute("work"), null);
assert.equal(canonicalFolderRoute("%E0%A4%A"), null, "a malformed escape is no alias");

// ─── Alias folders ───

assert.equal(isAliasFolder({ path: "trash", title: "Trash", is_system: false, type: "MAILBOX" }), true);
assert.equal(isAliasFolder({ path: "sent-items", title: "Sent Items", type: "FOLDER" }), true);
assert.equal(isAliasFolder({ path: "deleted", title: "Deleted", is_system: true, type: "MAILBOX" }), false);
assert.equal(isAliasFolder({ path: "trash", title: "Trash", type: "LABEL" }), false, "a label is a tag");
assert.equal(isAliasFolder({ path: "work", title: "Work", type: "FOLDER" }), false);

const row = (id: number, path: string, title: string, type: MailLablesType, is_system = false) =>
  ({ id, path, title, type, is_system, total_count: 0, unread_count: 0, read_count: 0 }) as unknown as MailBoxListAPIResponse;
const stored = [
  row(8898, "trash", "Trash", MailLablesType.MAILBOX),
  row(6, "deleted", "Deleted", MailLablesType.MAILBOX, true),
  row(1, "inbox", "Inbox", MailLablesType.MAILBOX, true),
  row(5, "spam", "Spam", MailLablesType.MAILBOX, true),
  row(8899, "junk", "Junk", MailLablesType.MAILBOX),
  row(9000, "sent-items", "Sent Items", MailLablesType.FOLDER),
  row(12, "work", "Work", MailLablesType.FOLDER),
  row(13, "junk-ish", "Junk", MailLablesType.LABEL),
];
assert.deepEqual(withoutAliasFolders(stored).map((r) => r.id), [6, 1, 5, 12, 13]);
assert.deepEqual(withoutAliasFolders([row(6, "deleted", "Deleted", MailLablesType.MAILBOX, true), row(40, "deleted", "Deleted", MailLablesType.MAILBOX, true)]).map((r) => r.id), [6], "a system mailbox once");

// The sidebar's lists: by id (afd8c07), Deleted once, no "Trash"/"Junk" next to it
const split = splitMailboxRows(stored);
assert.deepEqual(split.mailboxes.map((r) => r.id), [1, 5, 6]);
assert.deepEqual(split.folders.map((r) => r.id), [12]);
assert.deepEqual(split.labels.map((r) => r.id), [13]);
assert.deepEqual(split.mailboxes.map(mailboxTitle), ["Inbox", "Spam", "Trash"]);

// A shared mailbox's folders: the same
const viewer = "me@x.in";
const box: SharedMailboxRow = {
  viewer, email: "team@x.in", share_id: "s1", name: "Team", type: "shared", domain_name: "x.in", role: "read",
  scope_type: "mailbox", folder_ids: null, shared_by: null, position: 0, synced_at: 0,
};
const sharedFolder = (id: number, path: string, title: string, is_system: boolean, unread = 0): SharedMailboxFolderRow => ({
  viewer, mailbox: "team@x.in", id, email: "team@x.in", path, title, type: "MAILBOX", color: null, special_use: null,
  is_system, total_count: unread, unread_count: unread, read_count: 0,
});
const [shared] = toSharedItems([box], [
  sharedFolder(70, "trash", "Trash", false, 2),
  sharedFolder(61, "deleted", "Deleted", true, 1),
  sharedFolder(60, "inbox", "Inbox", true, 3),
]);
assert.deepEqual(shared.folders.map((f) => f.id), [60, 61]);
assert.equal(shared.unread_count, 4);

console.log("mailbox-aliases tests passed");
