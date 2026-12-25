import assert from "node:assert/strict";
import { MAX_RESTORE_AGE_MS, planRestore, restoreSummary } from "./restore";
import type { UploadRecord } from "./types";

const NOW = 10 * MAX_RESTORE_AGE_MS;

function rec(id: string, extra: Partial<UploadRecord> = {}): UploadRecord {
  return {
    id,
    accountEmail: "me@x.com",
    name: `${id}.bin`,
    size: 100,
    mimeType: "application/octet-stream",
    target: { kind: "drive", providerId: "s3", accountId: "a", parentId: "root" },
    source: "files",
    idempotencyKey: `k-${id}`,
    createdAt: NOW - 1000,
    updatedAt: NOW - 1000,
    stagedId: `st-${id}`,
    staged: true,
    ownerTab: "dead-tab",
    ...extra,
  };
}

const records = [
  rec("ok-late", { createdAt: NOW - 10 }),
  rec("ok-early", { createdAt: NOW - 5000, session: { uploadId: "u", mode: "proxy", chunkSize: 8, received: 50 } }),
  rec("paused", { paused: true }),
  rec("other-account", { accountEmail: "you@x.com" }),
  rec("live-tab", { ownerTab: "tab-2" }),
  rec("not-staged", { staged: false }),
  rec("no-copy", { stagedId: undefined }),
  rec("too-old", { updatedAt: NOW - MAX_RESTORE_AGE_MS - 1 }),
];

const plan = planRestore(records, { email: " Me@X.com ", liveTabs: new Set(["tab-2"]), now: NOW });
assert.deepEqual(plan.offer.map((r) => r.id), ["ok-early", "paused", "ok-late"]);
assert.deepEqual(plan.keep.map((r) => r.id).sort(), ["live-tab", "other-account"]);
assert.deepEqual(plan.abandon.map((r) => r.id).sort(), ["no-copy", "not-staged", "too-old"]);

// no account yet: nothing is touched
const none = planRestore(records, { email: "", liveTabs: new Set(), now: NOW });
assert.equal(none.keep.length, records.length);

assert.deepEqual(restoreSummary([{ size: 10 }, { size: 5 }]), { count: 2, bytes: 15, title: "2 uploads didn't finish" });
assert.equal(restoreSummary([{ size: 1 }]).title, "1 upload didn't finish");

console.log("restore.test: ok");
