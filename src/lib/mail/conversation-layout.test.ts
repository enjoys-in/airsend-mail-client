// Run: node_modules/.bin/jiti src/lib/mail/conversation-layout.test.ts
import assert from "node:assert/strict";
import { conversationLayout, initiallyExpanded } from "./conversation-layout";
import { countsAfterArrival, isThreadUnread, threadCountLabel } from "./thread-row";

const m = (message_id: string, is_read = true) => ({ message_id, is_read });
const shape = (items: ReturnType<typeof conversationLayout<{ message_id: string }>>) =>
  items.map((i) => (i.kind === "more" ? `+${i.count}` : `${i.message.message_id}${i.expanded ? "*" : ""}`));

// Opened the newest of two: both show, the opened one expanded
assert.deepEqual(shape(conversationLayout([m("a"), m("b")], initiallyExpanded([m("a"), m("b")], "b"), false)), ["a", "b*"]);

// Seven mails, the newest opened: first, "4 older", the last two
const seven = ["a", "b", "c", "d", "e", "f", "g"].map((id) => m(id));
assert.deepEqual(shape(conversationLayout(seven, initiallyExpanded(seven, "g"), false)), ["a", "+4", "f", "g*"]);
// ...an unread one in the middle stays visible and expanded, splitting the hidden run
const withUnread = seven.map((x) => (x.message_id === "d" ? m("d", false) : x));
assert.deepEqual(shape(conversationLayout(withUnread, initiallyExpanded(withUnread, "g"), false)), ["a", "+2", "d*", "e", "f", "g*"]);
// ...a single hidden mail is just shown on one line, not as "1 older"
const four = ["a", "b", "c", "d"].map((id) => m(id));
assert.deepEqual(shape(conversationLayout(four, initiallyExpanded(four, "d"), false)), ["a", "b", "c", "d*"]);
// ...and "show all" lists every one
assert.deepEqual(shape(conversationLayout(seven, initiallyExpanded(seven, "g"), true)), ["a", "b", "c", "d", "e", "f", "g*"]);
// Opened an older mail: it is expanded where it is
assert.deepEqual(shape(conversationLayout(seven, initiallyExpanded(seven, "c"), false)), ["a", "b", "c*", "+2", "f", "g"]);
assert.deepEqual(conversationLayout([], new Set(), false), []);

// Rows of the list
assert.equal(isThreadUnread({ is_read: true, unread_count: 2 }), true, "the newest read, an older one not");
assert.equal(isThreadUnread({ is_read: false, unread_count: 0 }), false, "the counts win");
assert.equal(isThreadUnread({ is_read: false }), true, "no counts: its own state");
assert.equal(threadCountLabel({ thread_count: 3 }), 3);
assert.equal(threadCountLabel({ thread_count: 1 }), null);
assert.equal(threadCountLabel({}), null);
assert.deepEqual(countsAfterArrival({ thread_count: 2, unread_count: 0, is_read: true }, { is_read: false }), { thread_count: 3, unread_count: 1 });
assert.deepEqual(countsAfterArrival({ is_read: false }, { is_read: false }), { thread_count: 2, unread_count: 2 }, "a row without counts");
assert.deepEqual(countsAfterArrival(null, { is_read: true }), { thread_count: 1, unread_count: 0 }, "a new conversation");

console.log("conversation-layout.test: ok");
