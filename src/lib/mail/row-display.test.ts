import assert from "node:assert/strict";
import { cleanPreview, labelsOf, rowDate, senderLabel, senderParts } from "./row-display";

// senderParts / senderLabel: the name, else the address
assert.deepEqual(senderParts("Mullayam Singh <mullayam@saveit.in>"), { name: "Mullayam Singh", address: "mullayam@saveit.in" });
assert.deepEqual(senderParts('"GitHub" <noreply@github.com>'), { name: "GitHub", address: "noreply@github.com" });
assert.deepEqual(senderParts("alice@example.com"), { name: "", address: "alice@example.com" });
assert.equal(senderLabel("Windscribe <noreply@windscribe.com>"), "Windscribe");
assert.equal(senderLabel("<only@address.io>"), "only@address.io");
assert.equal(senderLabel(""), "(unknown sender)");

// cleanPreview: links, markup leftovers and rules go; the words stay
assert.equal(
  cleanPreview("Company Logo [https://share.windscribe.com/email/logo@2x.png?v=20261223] Our holiday email, minus the"),
  "Company Logo Our holiday email, minus the",
);
assert.equal(cleanPreview("https://airsend.in/v2/u/mail/inbox"), "");
assert.equal(cleanPreview("</plaint"), "");
assert.equal(cleanPreview("Hello <b>there</b> &amp; welcome&nbsp;back"), "Hello there & welcome back");
assert.equal(cleanPreview("---------- Forwarded message --------- From: Saveit OTP"), "Forwarded message From: Saveit OTP");
assert.equal(cleanPreview("Unspam: https://unspam.email/?utm_medium=email&utm_source=x"), "Unspam:");
assert.equal(cleanPreview("Visit www.example.com today"), "Visit today");
assert.equal(cleanPreview(null), "");
assert.equal(cleanPreview("2 < 3 and 5 > 4"), "2 < 3 and 5 > 4", "comparisons are not tags");

// rowDate: time today, Yesterday, "16 Dec" this year, with the year before
const now = new Date(2026, 11, 30, 15, 0);
assert.equal(rowDate(new Date(2026, 11, 30, 7, 44), now), "07:44 AM");
assert.equal(rowDate(new Date(2026, 11, 30, 19, 5), now), "07:05 PM");
assert.equal(rowDate(new Date(2026, 11, 30, 0, 15), now), "12:15 AM");
assert.equal(rowDate(new Date(2026, 11, 29, 23, 0), now), "Yesterday");
assert.equal(rowDate(new Date(2026, 11, 16, 9, 0), now), "16 Dec");
assert.equal(rowDate(new Date(2025, 0, 3, 9, 0), now), "3 Jan 2025");
assert.equal(rowDate("not a date", now), "");
assert.equal(rowDate(undefined, now), "");

// labelsOf: the label paths among the tags, in the labels' order; categories and other tags are not labels
const labels = [{ path: "work", title: "Work" }, { path: "family", title: "Family" }, { path: "travel", title: "Travel" }];
assert.deepEqual(labelsOf(["personal", "travel", "category:social", "work"], labels).map((l) => l.title), ["Work", "Travel"]);
assert.deepEqual(labelsOf(undefined, labels), []);

console.log("row-display.test: ok");
