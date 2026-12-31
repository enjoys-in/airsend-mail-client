import assert from "node:assert/strict";
import { activeSharedMailbox, sharedImapAccess, sharedImapUsername } from "./shared-imap-login";

// Username: <shared mailbox>*<member>, lower-cased and trimmed, as the IMAP server's SharedLogin builds it
assert.equal(sharedImapUsername("support@acme.com", "me@acme.com"), "support@acme.com*me@acme.com");
assert.equal(sharedImapUsername(" Support@Acme.com ", "ME@acme.com\n"), "support@acme.com*me@acme.com");
assert.equal(sharedImapUsername("support@acme.com", ""), "");
assert.equal(sharedImapUsername(null, "me@acme.com"), "");
assert.equal(sharedImapUsername("support", "me@acme.com"), "");

// Read: read and mark read/unread only, no folder changes
const read = sharedImapAccess("read", "mailbox");
assert.equal(read.canChangeMail, false);
assert.equal(read.canEditFolders, false);
assert.equal(read.someFolders, false);
assert.equal(read.notes.length, 2);
assert.match(read.notes[0], /^Read only/);

// Manage / send_as on the whole mailbox: mail and folders
for (const role of ["manage", "send_as"] as const) {
    const a = sharedImapAccess(role, "mailbox");
    assert.equal(a.canChangeMail, true);
    assert.equal(a.canEditFolders, true);
    assert.equal(a.notes.length, 2);
}

// A share of some folders: mail changes with manage, never folders, and only those folders show
const some = sharedImapAccess("manage", "folders");
assert.equal(some.canChangeMail, true);
assert.equal(some.canEditFolders, false);
assert.equal(some.someFolders, true);
assert.equal(some.notes.length, 3);
assert.match(some.notes[2], /only the folders shared with you/);

// Unknown role: treated as read
assert.equal(sharedImapAccess(undefined, undefined).canChangeMail, false);

// Active mailbox: matched in any case, null for the account's own or one no longer shared
const list = [{ owner_email: "support@acme.com" }, { owner_email: "Sales@acme.com" }];
assert.equal(activeSharedMailbox("SUPPORT@acme.com", list), list[0]);
assert.equal(activeSharedMailbox("sales@acme.com", list), list[1]);
assert.equal(activeSharedMailbox(null, list), null);
assert.equal(activeSharedMailbox("gone@acme.com", list), null);

console.log("shared-imap-login tests passed");
