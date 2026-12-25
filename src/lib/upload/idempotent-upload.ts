// ============================================================================
// Idempotent uploads to the files service (workspace attachments, team files, Files).
//
// One logical upload has one `Idempotency-Key` (uuid v4), reused for every retry of it: the automatic ones below and a
// manual Retry. The files service then stores the bytes once:
//   - 409 `{ code: "upload_in_progress" }` + Retry-After: an earlier try with this key is still being stored. Wait and ask
//     again with the same key; never start a new upload.
//   - a repeat after success answers with the file that try stored: that is a success.
// An answer lost on the way back (a proxy gives up on a slow upload with a 504 that has no CORS headers, a dropped
// connection) is therefore safe to retry automatically, with the same key, before any error is shown. A repeat of a
// stored upload comes back as the same answer (with `Idempotent-Replayed: true`).
//
// An older files service does not know the header, and its CORS rules do not allow it, so a request carrying it would
// not even be sent. `idempotencySupported` asks once per session (a GET with the header) and the header is only sent
// when the service accepts it; otherwise uploads behave exactly as they did before (no header, no blind re-upload).
// ============================================================================

export const IDEMPOTENCY_HEADER = "Idempotency-Key";

/** A new uuid v4 for one logical upload. */
export function newIdempotencyKey(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// ── Does the service accept the header? ──

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

const support = new Map<string, Promise<boolean>>();

/**
 * True when the files service at `baseUrl` accepts an `Idempotency-Key` header (asked once per session; a GET carrying
 * the header is refused by the browser when the service's CORS rules don't list it). False for an older service, and
 * while the service can't be reached (asked again next time).
 */
export function idempotencySupported(baseUrl: string, fetchImpl: Fetch = (i, init) => fetch(i, init)): Promise<boolean> {
  const known = support.get(baseUrl);
  if (known) return known;
  const probe = (async () => {
    const url = `${baseUrl}/api/auth/get-session`;
    try {
      await fetchImpl(url, { credentials: "include", headers: { [IDEMPOTENCY_HEADER]: newIdempotencyKey() } });
      return true;
    } catch {
      // Refused: the header (an older service), or the service is down. Only a plain request answering tells them apart.
      try {
        await fetchImpl(url, { credentials: "include" });
        return false;
      } catch {
        support.delete(baseUrl); // unknown: ask again on the next upload
        return false;
      }
    }
  })();
  support.set(baseUrl, probe);
  return probe;
}

/** Tests only. */
export function resetIdempotencySupport(): void {
  support.clear();
}

// ── The same key for a manual retry of the same file ──

const RETRY_KEY_TTL_MS = 60 * 60_000;
const retryKeys = new Map<string, { key: string; at: number }>();

/** What identifies "the same file to the same place" when the user picks it again after a failure. */
export function uploadFingerprint(file: { name: string; size: number; lastModified?: number }, target: string): string {
  return `${target}|${file.name}|${file.size}|${file.lastModified ?? 0}`;
}

/** The key of an earlier, unconfirmed upload of this file to this place (within an hour), else a new one. */
export function keyForUpload(fingerprint: string): string {
  const now = Date.now();
  for (const [fp, entry] of retryKeys) if (now - entry.at > RETRY_KEY_TTL_MS) retryKeys.delete(fp);
  const existing = retryKeys.get(fingerprint);
  if (existing) return existing.key;
  const key = newIdempotencyKey();
  retryKeys.set(fingerprint, { key, at: now });
  return key;
}

/** The upload is confirmed (or abandoned): the next upload of the same file is a new one. */
export function forgetUploadKey(fingerprint: string): void {
  retryKeys.delete(fingerprint);
}

// ── The retry loop ──

/**
 * How one failed try is treated:
 *  - `in_progress`  409 upload_in_progress: an earlier try with this key is still being stored. Wait, ask again.
 *  - `lost`         the request was (at least partly) sent and no answer came back. It may have been stored.
 *  - `unreachable`  nothing reached the service (down, offline, DNS).
 *  - `fatal`        an answer that won't change by asking again (400, 403, 413, ...).
 */
export type UploadFailureKind = "in_progress" | "lost" | "unreachable" | "fatal";

export type UploadState =
  /** The answer was lost: trying again with the same key. */
  | "reconnecting"
  /** The service is still storing an earlier try: waiting before asking again. */
  | "waiting";

export interface IdempotentUploadOptions<T> {
  /** One try. `key` is null when the header must not be sent (older service). */
  attempt: (key: string | null) => Promise<T>;
  classify: (err: unknown) => UploadFailureKind;
  /** The key of this logical upload. */
  key: string;
  /** Send the key (the service accepts it). */
  useKey: boolean;
  /**
   * Re-sending is safe even without the key (a chat attachment: the service refuses a second file for the same message).
   * Otherwise a lost answer is not retried when the key can't be sent: an older service would store the file twice.
   */
  safeWithoutKey?: boolean;
  /** Retry-After of an `in_progress` failure, in ms, when the service sent one. */
  retryAfterMs?: (err: unknown) => number | undefined;
  onState?: (state: UploadState) => void;
  signal?: AbortSignal;
  /** Automatic retries of a lost answer or an unreachable service before giving up. */
  maxLostRetries?: number;
  /** How long to keep waiting on an upload the service says is still in progress. */
  maxWaitMs?: number;
  /** Injected in tests. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  now?: () => number;
}

const LOST_BACKOFF_MS = [1_000, 3_000, 8_000];
const IN_PROGRESS_DEFAULT_MS = 2_000;
const IN_PROGRESS_MAX_STEP_MS = 30_000;

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason ?? new Error("aborted"));
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error("aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Runs an upload, retrying with the same key where that can't store the file twice. Throws the last failure when it
 * gives up (a fatal answer, the service unreachable, a lost answer that can't be retried safely, or a wait that ran out).
 */
export async function runIdempotentUpload<T>(opts: IdempotentUploadOptions<T>): Promise<T> {
  const wait = opts.sleep ?? sleep;
  const now = opts.now ?? Date.now;
  const maxLost = opts.maxLostRetries ?? LOST_BACKOFF_MS.length;
  const maxWait = opts.maxWaitMs ?? 5 * 60_000;
  const retrySafe = opts.useKey || !!opts.safeWithoutKey;
  let lost = 0;
  let waitingSince: number | null = null;
  let step = IN_PROGRESS_DEFAULT_MS;

  for (;;) {
    try {
      return await opts.attempt(opts.useKey ? opts.key : null);
    } catch (err) {
      if (opts.signal?.aborted) throw err;
      const kind = opts.classify(err);
      if (kind === "in_progress") {
        // An older service answers "still uploading" by message id too: the same wait applies.
        waitingSince ??= now();
        if (now() - waitingSince >= maxWait) throw err;
        const hinted = opts.retryAfterMs?.(err);
        const delay = Math.min(IN_PROGRESS_MAX_STEP_MS, Math.max(500, hinted ?? step));
        step = Math.min(IN_PROGRESS_MAX_STEP_MS, Math.round(step * 1.5));
        opts.onState?.("waiting");
        await wait(delay, opts.signal);
        continue;
      }
      // Lost answer, or nothing got through (a proxy's 502 without CORS headers looks the same): the same key can't store
      // the file twice, so try again before showing "can't reach".
      if ((kind === "lost" || kind === "unreachable") && retrySafe && lost < maxLost) {
        const delay = LOST_BACKOFF_MS[Math.min(lost, LOST_BACKOFF_MS.length - 1)];
        lost++;
        opts.onState?.("reconnecting");
        await wait(delay, opts.signal);
        continue;
      }
      throw err;
    }
  }
}

/** Retry-After as ms: seconds or an HTTP date. */
export function parseRetryAfter(value: string | null | undefined, now = Date.now()): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Math.round(Number(trimmed) * 1000);
  const at = Date.parse(trimmed);
  return Number.isFinite(at) ? Math.max(0, at - now) : undefined;
}
