// Run: node_modules/.bin/jiti src/components/system-notifications/notices.test.ts
import assert from "node:assert/strict";
import { canDismiss, compareNotices, isLive, msToNextChange, parseNotice, safeLink, upsertNotice, visibleNotices, type SystemNotice } from "./notices";

const now = Date.parse("2027-01-01T10:00:00Z");
const HOUR = 3_600_000;
const iso = (offset: number) => new Date(now + offset).toISOString();

let seq = 0;
const notice = (over: Partial<SystemNotice> = {}): SystemNotice => ({
  id: `n${++seq}`,
  title: "T",
  message: "M",
  format: "text",
  level: "info",
  link_url: null,
  link_label: null,
  starts_at: iso(-HOUR),
  expires_at: null,
  dismissible: true,
  created_at: iso(-HOUR),
  updated_at: iso(-HOUR),
  ...over,
});

// live: started, not over (start and end exactly at now)
assert.ok(isLive(notice(), now));
assert.ok(isLive(notice({ starts_at: iso(0) }), now));
assert.ok(!isLive(notice({ starts_at: iso(1) }), now));
assert.ok(!isLive(notice({ expires_at: iso(0) }), now));
assert.ok(isLive(notice({ expires_at: iso(1) }), now));

// what shows: live, not dismissed (a critical one always), most severe then newest
const info = notice({ starts_at: iso(-10) });
const warning = notice({ level: "warning", starts_at: iso(-50) });
const oldCritical = notice({ level: "critical", starts_at: iso(-100), dismissible: false });
const newCritical = notice({ level: "critical", starts_at: iso(-5), dismissible: false });
const success = notice({ level: "success", starts_at: iso(-1) });
const later = notice({ starts_at: iso(HOUR) });
const over = notice({ expires_at: iso(-1) });
const closed = notice();
const shown = visibleNotices([info, warning, oldCritical, newCritical, success, later, over, closed], new Set([closed.id, oldCritical.id]), now);
assert.deepEqual(shown.map((n) => n.id), [newCritical, oldCritical, warning, info, success].map((n) => n.id));
assert.deepEqual([success, info].sort(compareNotices).map((n) => n.id), [info.id, success.id]);
assert.ok(!canDismiss(newCritical));
assert.ok(!canDismiss(notice({ dismissible: false })));
assert.ok(canDismiss(info));

// the next start or end
assert.equal(msToNextChange([later, info], now), HOUR);
assert.equal(msToNextChange([notice({ expires_at: iso(5 * 60_000) }), later], now), 5 * 60_000);
assert.equal(msToNextChange([info, over], now), null);

// upsert
const list = [info, warning];
const changed = { ...info, title: "Changed" };
assert.deepEqual(upsertNotice(list, changed).map((n) => n.title), ["Changed", "T"]);
assert.equal(upsertNotice(list, later).length, 3);

// links: http(s) only
assert.equal(safeLink("https://status.airsend.in/x"), "https://status.airsend.in/x");
assert.equal(safeLink("javascript:alert(1)"), null);
assert.equal(safeLink("data:text/html,x"), null);
assert.equal(safeLink("/relative"), null);
assert.equal(safeLink(null), null);

// from the network
assert.equal(parseNotice(null), null);
assert.equal(parseNotice({ id: 1, title: "x", message: "y" }), null);
const parsed = parseNotice({ id: "a", title: "<b>x</b>", message: "y", level: "weird", dismissible: undefined, link_url: "" })!;
assert.equal(parsed.level, "info");
assert.equal(parsed.title, "<b>x</b>", "kept as text");
assert.equal(parsed.dismissible, true);
assert.equal(parsed.link_url, null);
assert.equal(parseNotice({ id: "c", title: "x", message: "y", level: "critical", dismissible: true })!.dismissible, false);

// the message's format: "html" only when the API says so; anything else (an older API sends none) is plain text
assert.equal(parsed.format, "text");
assert.equal(parseNotice({ id: "h", title: "x", message: "<p>y</p>", format: "html" })!.format, "html");
assert.equal(parseNotice({ id: "h", title: "x", message: "<p>y</p>", format: "HTML" })!.format, "text");
assert.equal(parseNotice({ id: "h", title: "x", message: "<p>y</p>", format: 1 })!.format, "text");

console.log("notices.test: ok");
