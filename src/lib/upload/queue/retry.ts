// ============================================================================
// What to do after a failed request of a resumable upload. Pure, so the whole policy is unit tested (retry.test.ts).
//
//   continue  the server said where it is (409 offset_mismatch / incomplete): carry on from there, no wait
//   wait      try again after a delay (network, 5xx, 429 / Retry-After, "still in progress"); `counts` toward giving up
//   resync    ask the server what it holds, then carry on (an expired S3 part URL, a refused part list)
//   restart   the session is gone (410, 404): start a new one with the same Idempotency-Key
//   legacy    an older files service without /api/uploads: one request, as before
//   fatal     won't get better by asking again (400, 401, 403, 413, ...)
// ============================================================================

/** direct-put: a presigned S3 PUT; gdrive: Google's resumable session; the rest are our /api/uploads calls. */
export type UploadStep = "create" | "status" | "chunk" | "parts" | "direct-put" | "gdrive" | "complete" | "abort";

/** One failed request. */
export type Failure =
  | { type: "network"; step: UploadStep; sent: boolean }
  | {
      type: "http";
      step: UploadStep;
      status: number;
      code?: string;
      message?: string;
      received?: number;
      retryAfterMs?: number;
      /** The answer was our service's JSON error (an older service answers an unknown route in plain text). */
      json?: boolean;
    };

export type RetryAction =
  | { action: "continue"; received?: number }
  | { action: "wait"; delayMs: number; counts: boolean; reason: "network" | "server" | "busy" | "rate_limited" }
  | { action: "resync" }
  | { action: "restart" }
  | { action: "legacy" }
  | { action: "fatal"; message: string; code?: string };

/** Failed tries in a row (with no progress in between) before the upload is marked failed. */
export const MAX_ATTEMPTS = 8;
/** New sessions in a row (410 / 404) before giving up. */
export const MAX_RESTARTS = 3;

const BACKOFF_BASE_MS = 1_000;
const BACKOFF_MAX_MS = 30_000;
const BUSY_DEFAULT_MS = 2_000;
const RETRY_AFTER_MAX_MS = 5 * 60_000;

/** 1 s, 2 s, 4 s ... 30 s. */
export function backoffMs(attempt: number): number {
  return Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** Math.max(0, attempt));
}

const clampRetryAfter = (ms: number | undefined, fallback: number) =>
  ms === undefined || !Number.isFinite(ms) ? fallback : Math.min(RETRY_AFTER_MAX_MS, Math.max(250, ms));

export function decide(f: Failure, attempt: number): RetryAction {
  if (f.type === "network") return { action: "wait", delayMs: backoffMs(attempt), counts: true, reason: "network" };
  const { status, code, step } = f;

  // An older service: its router's plain-text 404 / 405 for /api/uploads. A JSON 404 is the new service speaking
  // ("Parent folder not found"): shown as it is.
  if (step === "create" && (((status === 404 || status === 405) && !f.json) || status === 501 || code === "resumable_unsupported")) {
    return { action: "legacy" };
  }
  if (status === 409 && (code === "offset_mismatch" || code === "incomplete")) {
    return typeof f.received === "number" && f.received >= 0 ? { action: "continue", received: f.received } : { action: "resync" };
  }
  if (status === 409 && (code === "upload_in_progress" || code === "chunk_in_progress")) {
    return { action: "wait", delayMs: clampRetryAfter(f.retryAfterMs, BUSY_DEFAULT_MS), counts: false, reason: "busy" };
  }
  if (status === 429) {
    return { action: "wait", delayMs: clampRetryAfter(f.retryAfterMs, backoffMs(attempt)), counts: false, reason: "rate_limited" };
  }
  if (status === 410 || code === "upload_expired") return { action: "restart" };
  // Our session endpoints: an unknown id is a session that is gone.
  if (status === 404 && step !== "create" && step !== "direct-put") return { action: "restart" };
  if (status === 408 || status >= 500) {
    return { action: "wait", delayMs: clampRetryAfter(f.retryAfterMs, backoffMs(attempt)), counts: true, reason: "server" };
  }
  // A presigned part URL that expired (S3 answers 403), or a part S3 lost: get fresh URLs and the stored parts.
  if (step === "direct-put" && (status === 403 || status === 400 || status === 404)) return { action: "resync" };
  // A chunk that arrived damaged: nothing was kept, send it again.
  if (code === "checksum_mismatch" && step === "chunk") {
    return { action: "wait", delayMs: 500, counts: true, reason: "server" };
  }
  // The parts or size the server checks at the end don't match: look again at what S3 holds.
  if (step === "complete" && (code === "invalid_parts" || code === "size_mismatch" || code === "checksum_mismatch")) {
    return { action: "resync" };
  }
  return { action: "fatal", message: fatalMessage(f), code };
}

function fatalMessage(f: Extract<Failure, { type: "http" }>): string {
  switch (f.status) {
    case 401:
      return "Your session has expired. Sign in again to continue this upload.";
    case 403:
      return f.message || "You can't upload here.";
    case 413:
      return f.message || "This file is too large for this storage.";
    default:
      return f.message || `The upload failed (${f.status}).`;
  }
}

