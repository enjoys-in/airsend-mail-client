import assert from "node:assert/strict";
import { normalizeUtterance, parseVoiceCommand } from "./commands";

const nav = (text: string) => {
  const cmd = parseVoiceCommand(text);
  return cmd?.kind === "navigate" ? cmd.path : cmd?.kind ?? null;
};

// ── mailboxes, by any of their names ──
assert.equal(nav("Open inbox."), "/v2/u/mail/inbox");
assert.equal(nav("open my inbox"), "/v2/u/mail/inbox");
assert.equal(nav("Go to sent"), "/v2/u/mail/sent");
assert.equal(nav("show sent items"), "/v2/u/mail/sent");
assert.equal(nav("open the drafts folder"), "/v2/u/mail/drafts");
assert.equal(nav("open trash"), "/v2/u/mail/deleted", "trash is the deleted mailbox");
assert.equal(nav("Take me to the bin"), "/v2/u/mail/deleted");
assert.equal(nav("open junk mail"), "/v2/u/mail/spam", "junk is spam");
assert.equal(nav("switch to archive"), "/v2/u/mail/archive");
assert.equal(nav("open snoozed emails"), "/v2/u/mail/snoozed");
assert.equal(nav("open starred"), null, "no Starred mail view");
assert.equal(nav("Please open inbox please"), "/v2/u/mail/inbox");

// ── app pages ──
assert.equal(nav("open settings"), "/v2/u/settings");
assert.equal(nav("open calendar"), "/v2/calender");
assert.equal(nav("go to files"), "/v2/files");
assert.equal(nav("open meetings"), "/v2/meet");

// ── compose ──
assert.equal(nav("New email"), "compose");
assert.equal(nav("compose a new message"), "compose");
assert.equal(nav("write an email"), "compose");

// ── dictation stays text ──
assert.equal(nav("I will open the inbox tomorrow and reply to you"), null, "a sentence, not a command");
assert.equal(nav("Thanks for the update on the inbox"), null);
assert.equal(nav("open the pod bay doors"), null, "unknown place");
assert.equal(nav(""), null);
assert.equal(nav(null as unknown as string), null);

assert.equal(normalizeUtterance("  Open,   INBOX!! "), "open inbox");

console.log("voice commands: ok");
