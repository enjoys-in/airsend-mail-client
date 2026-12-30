import assert from "node:assert/strict";
import { DEFAULT_SWIPE, readSwipeSettings, swipeCommits, swipeDirection, swipeEffect } from "./swipe-actions";

// readSwipeSettings: the defaults for what is missing or unknown
assert.deepEqual(readSwipeSettings(undefined), DEFAULT_SWIPE);
assert.deepEqual(readSwipeSettings({ right: "star" }), { right: "star", left: "delete" });
assert.deepEqual(readSwipeSettings({ right: "explode", left: "none" }), { right: "archive", left: "none" });
assert.deepEqual(readSwipeSettings("archive"), DEFAULT_SWIPE);

// swipeEffect: toggles follow the row
assert.deepEqual(swipeEffect("read", { unread: true }), { action: "mark_as_read", label: "Read" });
assert.deepEqual(swipeEffect("read", { unread: false }), { action: "mark_as_unread", label: "Unread" });
assert.equal(swipeEffect("star", { unread: false, is_starred: true })?.action, "unstar");
assert.equal(swipeEffect("pin", { unread: false })?.action, "pin");
assert.equal(swipeEffect("important", { unread: false, is_important: true })?.action, "unimportance");
assert.equal(swipeEffect("archive", { unread: false })?.action, "archive");
assert.equal(swipeEffect("none", { unread: false }), null);

// swipeCommits: a share of the width, at least 80 px
assert.equal(swipeCommits(100, 400), false);
assert.equal(swipeCommits(140, 400), true);
assert.equal(swipeCommits(-140, 400), true);
assert.equal(swipeCommits(70, 150), false, "at least 80 px on a narrow row");
assert.equal(swipeCommits(80, 150), true);

assert.equal(swipeDirection(5), "right");
assert.equal(swipeDirection(-5), "left");

console.log("swipe-actions.test: ok");
