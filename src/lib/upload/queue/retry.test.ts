import assert from "node:assert/strict";
import { backoffMs, decide, type Failure } from "./retry";

const http = (status: number, extra: Partial<Extract<Failure, { type: "http" }>> = {}): Failure => ({
  type: "http",
  step: "chunk",
  status,
  ...extra,
});

// backoff: 1 s doubling, capped at 30 s
assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 10].map(backoffMs), [1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);

// network errors back off and count
assert.deepEqual(decide({ type: "network", step: "chunk", sent: true }, 2), { action: "wait", delayMs: 4000, counts: true, reason: "network" });

// 409 offset_mismatch / incomplete: continue from the server's offset; without one, ask (resync)
assert.deepEqual(decide(http(409, { code: "offset_mismatch", received: 42 }), 0), { action: "continue", received: 42 });
assert.deepEqual(decide(http(409, { code: "incomplete", received: 0, step: "complete" }), 0), { action: "continue", received: 0 });
assert.deepEqual(decide(http(409, { code: "offset_mismatch" }), 0), { action: "resync" });

// 409 in progress: Retry-After, not counted
assert.deepEqual(decide(http(409, { code: "chunk_in_progress", retryAfterMs: 3000 }), 0), { action: "wait", delayMs: 3000, counts: false, reason: "busy" });
assert.deepEqual(decide(http(409, { code: "upload_in_progress", step: "complete" }), 0), { action: "wait", delayMs: 2000, counts: false, reason: "busy" });

// 429: Retry-After (bounded), not counted; without one, the backoff
assert.deepEqual(decide(http(429, { retryAfterMs: 90_000 }), 0), { action: "wait", delayMs: 90_000, counts: false, reason: "rate_limited" });
assert.equal((decide(http(429, { retryAfterMs: 3_600_000 }), 0) as { delayMs: number }).delayMs, 300_000);
assert.deepEqual(decide(http(429), 3), { action: "wait", delayMs: 8000, counts: false, reason: "rate_limited" });

// 5xx / 408: back off and count (Retry-After honoured)
assert.deepEqual(decide(http(503), 0), { action: "wait", delayMs: 1000, counts: true, reason: "server" });
assert.deepEqual(decide(http(502, { retryAfterMs: 5000 }), 0), { action: "wait", delayMs: 5000, counts: true, reason: "server" });

// 410 / unknown session: start a new one
assert.deepEqual(decide(http(410, { code: "upload_expired" }), 0), { action: "restart" });
assert.deepEqual(decide(http(404, { step: "status" }), 0), { action: "restart" });
assert.deepEqual(decide(http(404, { step: "gdrive" }), 0), { action: "restart" });

// an older service: /api/uploads unknown or unsupported → the single-request upload
assert.deepEqual(decide(http(404, { step: "create" }), 0), { action: "legacy" });
assert.deepEqual(decide(http(405, { step: "create" }), 0), { action: "legacy" });
// ...but a JSON 404 / 405 is the new service: "Parent folder not found" is shown
assert.deepEqual(decide(http(404, { step: "create", json: true, message: "Parent folder not found" }), 0), {
  action: "fatal",
  message: "Parent folder not found",
  code: undefined,
});
assert.equal(decide(http(405, { step: "create", json: true, code: "wrong_mode" }), 0).action, "fatal");
assert.deepEqual(decide(http(501, { step: "create", code: "resumable_unsupported" }), 0), { action: "legacy" });

// S3 refused a part (expired signature): fresh URLs and stored parts
assert.deepEqual(decide(http(403, { step: "direct-put" }), 0), { action: "resync" });
// complete refused the parts: look at what S3 holds
assert.deepEqual(decide(http(400, { step: "complete", code: "invalid_parts" }), 0), { action: "resync" });
// a damaged chunk: send it again
assert.equal(decide(http(400, { code: "checksum_mismatch" }), 0).action, "wait");

// fatal
assert.deepEqual(decide(http(413, { step: "create" }), 0), { action: "fatal", message: "This file is too large for this storage.", code: undefined });
assert.equal(decide(http(401), 0).action, "fatal");
assert.equal(decide(http(403, { step: "create", message: "Not a member" }), 0).action, "fatal");
assert.equal((decide(http(400, { code: "invalid_chunk", message: "bad chunk" }), 0) as { message: string }).message, "bad chunk");

console.log("retry.test: ok");
