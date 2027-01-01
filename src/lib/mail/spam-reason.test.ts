import assert from "node:assert/strict";
// Relative imports: run with node_modules/.bin/jiti.exe src/lib/mail/spam-reason.test.ts
import { blockedEntryFor, fromAddress, isSpamFolder, spamDetails, spamReason } from "./spam-reason";

// ─── The From address ───

assert.equal(fromAddress('"Abi Riaz" <AbihaBatoolRiaz009@Gmail.com>'), "abihabatoolriaz009@gmail.com");
assert.equal(fromAddress("spam@bad.example"), "spam@bad.example");
assert.equal(fromAddress("No address"), "");
assert.equal(fromAddress(null), "");

// ─── Blocked-list entries, as intake matches them ───

assert.deepEqual(blockedEntryFor(["a@b.com"], "a@b.com"), { scope: "sender", entry: "a@b.com" });
assert.deepEqual(blockedEntryFor(["A@B.com "], "a@b.com"), { scope: "sender", entry: "A@B.com " }, "case and spaces");
assert.deepEqual(blockedEntryFor(["b.com"], "a@b.com"), { scope: "domain", entry: "b.com" });
assert.deepEqual(blockedEntryFor(["@b.com"], "a@b.com"), { scope: "domain", entry: "@b.com" }, "legacy @domain entry");
// The address wins over its domain, whatever the order
assert.deepEqual(blockedEntryFor(["b.com", "a@b.com"], "a@b.com"), { scope: "sender", entry: "a@b.com" });
assert.equal(blockedEntryFor(["b.com"], "a@mail.b.com"), null, "not subdomains");
assert.equal(blockedEntryFor(["c@b.com"], "a@b.com"), null, "another address at the domain");
assert.equal(blockedEntryFor(["a@b.com"], "xa@b.com"), null);
assert.equal(blockedEntryFor([], "a@b.com"), null);
assert.equal(blockedEntryFor(null, "a@b.com"), null);
assert.equal(blockedEntryFor(["b.com", 42, null], "not-an-address"), null);

// ─── Why a mail is in Spam ───

const from = "Spammer <x@spam.test>";
// Only mail in Spam, under any of its names
assert.equal(spamReason({ from, folder: "inbox", blocked: ["x@spam.test"] }), null);
assert.equal(spamReason({ from, folder: null, blocked: ["x@spam.test"] }), null);
assert.deepEqual(spamReason({ from, folder: "Junk", blocked: ["x@spam.test"] }), { kind: "blocked_sender", address: "x@spam.test", entry: "x@spam.test" });
assert.deepEqual(spamReason({ from, folder: "spam", blocked: ["@spam.test"] }), {
  kind: "blocked_domain",
  address: "x@spam.test",
  domain: "spam.test",
  entry: "@spam.test",
});
// Blocked wins over what the filter said
assert.equal(spamReason({ from, folder: "spam", blocked: ["x@spam.test"], spamInfo: { isSpam: true, action: "spam" } })?.kind, "blocked_sender");
// Not blocked: marked as spam, with what intake stored
assert.deepEqual(spamReason({ from, folder: "spam", blocked: [] }), { kind: "marked", address: "x@spam.test", details: [] });
assert.deepEqual(spamReason({ from, folder: "Junk E-mail", blocked: ["other@spam.test"], spamInfo: null }), { kind: "marked", address: "x@spam.test", details: [] });
assert.deepEqual(spamReason({ from: "", folder: "spam", blocked: ["x@spam.test"] }), { kind: "marked", address: "", details: [] });

// ─── What intake stored (spam_info) ───

assert.deepEqual(spamDetails(null), []);
assert.deepEqual(spamDetails(undefined), []);
assert.deepEqual(spamDetails({ score: 0, tags: {}, isSpam: true, action: "blocked", summary: "Blocked sender: filed to spam" }), [
  "Its sender was blocked when it arrived.",
]);
assert.deepEqual(spamDetails({ score: 7.2, tags: { SPF_FAIL: 3, DKIM_REJECT: 2, BAYES: 2.2 }, isSpam: true, action: "spam" }), [
  "Our spam filter flagged it as likely spam.",
  "It failed the sender domain's SPF check.",
  "Its DKIM signature did not verify.",
]);
assert.deepEqual(spamDetails({ score: 1, tags: { SPF_SOFTFAIL: 1 }, isSpam: false, action: "deliver" }), [
  "It did not pass the sender domain's SPF check (soft fail).",
]);
// Delivered by the filter, in Spam by a rule or the user: nothing to tell
assert.deepEqual(spamDetails({ score: 0.5, tags: { SOMETHING: 0.5 }, isSpam: false, action: "deliver" }), []);
assert.deepEqual(spamDetails({ score: 0, tags: {}, isSpam: false, action: "allowed" }), []);
assert.deepEqual(
  spamReason({ from, folder: "spam", blocked: [], spamInfo: { action: "blocked" } }),
  { kind: "marked", address: "x@spam.test", details: ["Its sender was blocked when it arrived."] },
  "unblocked since",
);

// ─── The warning avatar ───

assert.equal(isSpamFolder("spam"), true);
assert.equal(isSpamFolder("inbox", "Junk"), true);
assert.equal(isSpamFolder("inbox", undefined), false);
assert.equal(isSpamFolder(), false);

console.log("spam-reason: all tests passed");
