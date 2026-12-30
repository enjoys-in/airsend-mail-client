// Run: node_modules/.bin/jiti src/lib/mail/reply-threading.test.ts
import assert from "node:assert/strict";
import { messageIds, replyThreading } from "./reply-threading";

// Replying to the first mail of a conversation (from Gmail): its real Message-ID, not the shortened one
assert.deepEqual(
  replyThreading({ messageId: "<CAF+abc_123@mail.gmail.com>" }, { uid: "CAFabc123", thread_id: "t1" }),
  { inReplyTo: "<CAF+abc_123@mail.gmail.com>", references: ["<CAF+abc_123@mail.gmail.com>"], thread_id: "t1" },
);
// Deeper in a conversation: the parent's References, then the parent
assert.deepEqual(
  replyThreading(
    { messageId: "<c@x>", references: "<a@x>\r\n <b@x>", inReplyTo: "<b@x>" },
    { uid: "c", references: ["<a@x>", "<b@x>"] },
  ).references,
  ["<a@x>", "<b@x>", "<c@x>"],
);
// No References on the parent: its In-Reply-To stands in
assert.deepEqual(replyThreading({ messageId: "<c@x>", inReplyTo: "<b@x>" }, {}).references, ["<b@x>", "<c@x>"]);
// A long chain keeps the first and the newest (20 in all)
const long = Array.from({ length: 30 }, (_, i) => `<m${i}@x>`).join(" ");
const trimmed = replyThreading({ messageId: "<last@x>", references: long }, {}).references;
assert.equal(trimmed.length, 20);
assert.equal(trimmed[0], "<m0@x>");
assert.equal(trimmed[19], "<last@x>");
// The original can't be read: the stored values, as before
assert.deepEqual(replyThreading(null, { uid: "abc", references: ["<a@x>"], thread_id: "t" }), {
  inReplyTo: "abc",
  references: ["<a@x>", "abc"],
  thread_id: "t",
});
assert.deepEqual(messageIds("junk <a@b> <c@d>"), ["<a@b>", "<c@d>"]);
assert.deepEqual(messageIds(undefined), []);

console.log("reply-threading.test: ok");
