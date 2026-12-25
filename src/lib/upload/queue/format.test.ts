import assert from "node:assert/strict";
import { bytesText, etaText, headerText, statusLine } from "./format";
import type { UploadView } from "./types";

assert.equal(bytesText(0), "0 B");
assert.equal(bytesText(512), "512 B");
assert.equal(bytesText(1536), "1.5 KB");
assert.equal(bytesText(12 * 1024 * 1024), "12 MB");
assert.equal(bytesText(1.25 * 1024 ** 3), "1.3 GB");
assert.equal(etaText(undefined), undefined);
assert.equal(etaText(0.2), "1 s left");
assert.equal(etaText(150), "3 min left");
assert.equal(etaText(3 * 3600 + 20 * 60), "3 h 20 min left");

const base: UploadView = {
  id: "1",
  name: "a.bin",
  size: 100 * 1024 * 1024,
  mimeType: "",
  source: "files",
  target: { kind: "drive", providerId: "s3", accountId: "a", parentId: "root" },
  status: "uploading",
  sent: 25 * 1024 * 1024,
  speed: 5 * 1024 * 1024,
  eta: 15,
  resumable: true,
  createdAt: 0,
};
assert.equal(statusLine(base, 0), "25 MB of 100 MB · 5.0 MB/s · 15 s left");
assert.equal(statusLine({ ...base, status: "retrying", retryAt: 8000, note: "Connection dropped, retrying…" }, 0), "Connection dropped · Retrying in 8 s");
assert.equal(statusLine({ ...base, status: "paused", restored: true }, 0), "Didn't finish · 25 MB of 100 MB");
assert.equal(statusLine({ ...base, status: "failed", error: "Nope" }, 0), "Nope");
assert.equal(headerText([base, { ...base, status: "queued" }, { ...base, status: "done" }]), "2 uploads in progress");
assert.equal(headerText([{ ...base, status: "done" }]), "1 upload complete");
assert.equal(headerText([{ ...base, status: "failed" }, { ...base, status: "done" }]), "1 upload failed");

console.log("format.test: ok");
