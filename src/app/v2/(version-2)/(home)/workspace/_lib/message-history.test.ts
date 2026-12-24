import assert from "node:assert/strict";
import type { ChatMessage } from "./chat-types";
import {
  applyDelta,
  applyReaction,
  evictConversations,
  nextWatermark,
  oldestServerMessage,
  prependOlder,
  replaceWithPage,
  storableMessage,
  trimConversation,
} from "./message-history";

const T0 = Date.parse("2026-12-01T10:00:00.000Z");
const at = (min: number) => new Date(T0 + min * 60_000).toISOString();

function msg(id: string, min: number, extra: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id,
    channelId: "c1",
    authorId: "a@x.in",
    authorName: "A",
    content: `m${id}`,
    type: "text",
    priority: "normal",
    createdAt: at(min),
    updatedAt: at(min),
    isEdited: false,
    isPinned: false,
    isPinnedPublic: false,
    mentions: [],
    reactions: [],
    attachments: [],
    threadReplyCount: 0,
    isDeleted: false,
    ...extra,
  };
}
const ids = (list: ChatMessage[]) => list.map((m) => m.id);

// ── new: a delta adds messages in time order ──
const base = [msg("1", 1), msg("2", 2)];
assert.deepEqual(ids(applyDelta(base, [msg("4", 4), msg("3", 3)])), ["1", "2", "3", "4"]);
assert.equal(applyDelta(base, []), base, "an empty delta keeps the same array (no re-render)");

// ── edit: the server copy replaces the cached one, in place ──
const edited = applyDelta(base, [msg("1", 1, { content: "fixed", isEdited: true, updatedAt: at(9) })]);
assert.deepEqual(ids(edited), ["1", "2"]);
assert.equal(edited[0].content, "fixed");
assert.equal(edited[0].isEdited, true);

// ── delete: a soft-deleted row replaces the copy, so no stale text survives ──
const deleted = applyDelta(base, [msg("2", 2, { content: "", isDeleted: true, updatedAt: at(9) })]);
assert.equal(deleted[1].isDeleted, true);
assert.equal(deleted[1].content, "");

// ── reactions: idempotent add, remove drops empty groups ──
let r = applyReaction(base[0], "👍", "b@x.in", true);
assert.equal(applyReaction(r, "👍", "B@x.in", true), r, "the same user twice is a no-op");
r = applyReaction(r, "👍", "c@x.in", true);
assert.deepEqual(r.reactions, [{ emoji: "👍", count: 2, userIds: ["b@x.in", "c@x.in"] }]);
r = applyReaction(applyReaction(r, "👍", "b@x.in", false), "👍", "c@x.in", false);
assert.deepEqual(r.reactions, []);
assert.equal(applyReaction(base[0], "👍", "b@x.in", false), base[0]);

// ── gap: a full page replaces the conversation; only unsent local copies survive ──
const cached = [msg("old1", 1), msg("old2", 2), msg("temp-9", 50, { sendStatus: "sending" })];
const page = [msg("p1", 40), msg("p2", 41)];
assert.deepEqual(ids(replaceWithPage(cached, page)), ["p1", "p2", "temp-9"], "messages across the gap are dropped");
// an upload still in flight on a message the page lacks stays; one older than the page does not
const uploading = msg("u1", 45, { attachments: [{ id: "local-u1", name: "a.png", url: "", mimeType: "image/png", size: 1, fileId: "u1" }] });
const stale = msg("u0", 5, { attachments: [{ id: "local-u0", name: "b.png", url: "", mimeType: "image/png", size: 1, fileId: "u0" }] });
assert.deepEqual(ids(replaceWithPage([stale, uploading], page)), ["p1", "p2", "u1"]);
// the server copy keeps an attachment that is still uploading
const withFile = replaceWithPage([msg("p1", 40, { attachments: uploading.attachments })], [msg("p1", 40)]);
assert.equal(withFile[0].attachments.length, 1);

// ── gap-fill when scrolling up: older pages are prepended, de-duplicated, local copy kept ──
const shown = [msg("5", 5, { content: "newer copy" }), msg("6", 6)];
const older = prependOlder(shown, [msg("3", 3), msg("4", 4), msg("5", 5, { content: "older copy" })]);
assert.deepEqual(ids(older), ["3", "4", "5", "6"]);
assert.equal(older[2].content, "newer copy");
assert.equal(oldestServerMessage([msg("temp-1", 0), ...shown])?.id, "5", "local copies are not a paging anchor");

// stable order for the same millisecond
assert.deepEqual(ids(applyDelta([msg("b", 1)], [msg("a", 1)])), ["a", "b"]);

// ── watermark: newest change minus 1 ms, never moves back, ignores local copies ──
assert.equal(nextWatermark(null, [msg("1", 1), msg("2", 2, { updatedAt: at(7) })]), new Date(T0 + 7 * 60_000 - 1).toISOString());
assert.equal(nextWatermark(at(30), [msg("1", 1)]), new Date(T0 + 30 * 60_000).toISOString());
assert.equal(nextWatermark(null, [msg("temp-1", 99)]), null);

// ── storage copy: no object URLs, progress, upload stand-ins or signed links ──
const stored = storableMessage(
  msg("s", 1, {
    attachments: [
      { id: "a1", name: "x", url: "https://cdn.x/f?X-Amz-Signature=abc", mimeType: "image/png", size: 1, previewUrl: "blob:1" },
      { id: "local-s", name: "y", url: "", mimeType: "image/png", size: 1, fileId: "s", uploadProgress: 40 },
      { id: "a2", name: "z", url: "/api/v1/files/a2/download", mimeType: "image/png", size: 1 },
    ],
  }),
);
assert.deepEqual(
  stored.attachments.map((a) => [a.id, a.url, a.previewUrl]),
  [
    ["a1", "", undefined],
    ["a2", "/api/v1/files/a2/download", undefined],
  ],
);
const plain = msg("p", 1);
assert.equal(storableMessage(plain), plain, "nothing to clean: same object");

// ── caps: per conversation keeps the newest, total drops least recently opened conversations ──
const rows = Array.from({ length: 10 }, (_, i) => ({ id: `r${i}`, at: T0 + i }));
assert.deepEqual(trimConversation(rows, 7), ["r0", "r1", "r2"]);
assert.deepEqual(trimConversation(rows, 10), []);
const usage = [
  { scope: "open", count: 30, lastOpened: 1 },
  { scope: "old", count: 20, lastOpened: 2 },
  { scope: "mid", count: 20, lastOpened: 3 },
  { scope: "new", count: 20, lastOpened: 4 },
];
assert.deepEqual(evictConversations(usage, 50, new Set(["open"])), ["old", "mid"], "the open conversation is never dropped");
assert.deepEqual(evictConversations(usage, 100), []);

console.log("message-history: all cases passed");
