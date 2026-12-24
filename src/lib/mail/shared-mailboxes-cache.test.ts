import assert from "node:assert/strict";
import { revokedMailboxes } from "./shared-mailboxes-cache";
import type { SharedMailboxItem } from "@/store/mails";

const box = (owner_email: string) => ({ owner_email }) as SharedMailboxItem;

// a mailbox listed before and not now: access removed
assert.deepEqual(revokedMailboxes([box("A@x.com"), box("b@x.com")], [box("b@x.com")]), ["a@x.com"]);
// nothing known before (first load, or no stored copy): nothing is dropped
assert.deepEqual(revokedMailboxes(undefined, []), []);
assert.deepEqual(revokedMailboxes([], [box("a@x.com")]), []);
// case changes are not removals; the account's own mailbox is never dropped
assert.deepEqual(revokedMailboxes([box("A@x.com")], [box("a@X.com")]), []);
assert.deepEqual(revokedMailboxes([box("me@x.com")], [], ["Me@x.com"]), []);
console.log("shared-mailboxes-cache: all cases passed");
