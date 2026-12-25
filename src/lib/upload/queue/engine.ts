// ============================================================================
// The resumable upload of one file: the state machine behind the upload manager. Browser-free (the transport, sleep and
// hash are injected), so it is unit tested with a scripted server (engine.test.ts).
//
// 1. POST /api/uploads opens a session (or, with the same Idempotency-Key, answers the one already open with what it
//    holds). The answer's `mode` says where the bytes go:
//      proxy             Telegram: chunks to PUT /api/uploads/:id (Content-Range), the server pipes them on
//      s3-direct         parts straight to S3 with presigned URLs (asked in batches, never stored), ETags kept
//      s3-direct-single  one presigned PUT (small files)
//      gdrive-direct     chunks straight to Google's resumable session
//    An older service (404 / 501) gets the file in one request (`legacy`), as before.
// 2. Every retry first asks where the upload stands (HEAD for proxy, GET for S3, the session itself for Google), then
//    carries on from there. 409 offset_mismatch carries on from the offset it names; 410 / 404 start a new session;
//    429 and "in progress" wait for Retry-After; network errors and 5xx back off (retry.ts).
// 3. POST /:id/complete (idempotent) answers the same item JSON as the legacy upload.
// ============================================================================

import { parseRetryAfter, sleep as defaultSleep } from "../idempotent-upload";
import { decide, MAX_ATTEMPTS, MAX_RESTARTS, type Failure, type UploadStep } from "./retry";
import { abortError, isAbortError, NetworkError, type HttpRequest, type HttpResponse, type Transport } from "./transport";
import type { S3Part, UploadMode, UploadSession, UploadTarget } from "./types";

export interface EngineInput {
  file: Blob;
  name: string;
  size: number;
  mimeType: string;
  target: UploadTarget;
  idempotencyKey: string;
  /** The session from before (a pause, a reload): resumed after asking the server where it stands. */
  session?: UploadSession;
}

export type EnginePhase =
  | { phase: "uploading" }
  | { phase: "retrying"; retryAt: number; reason: "network" | "server" | "busy" | "rate_limited"; attempt: number }
  | { phase: "offline" }
  | { phase: "saving" };

export interface EngineHooks {
  /** The session changed (opened, bytes stored, parts added) or is gone (undefined): persist it. */
  onSession?: (session: UploadSession | undefined) => void;
  /** Bytes stored or on their way. */
  onProgress?: (bytes: number) => void;
  onPhase?: (phase: EnginePhase) => void;
}

export interface LegacyContext {
  onProgress: (bytes: number) => void;
  onPhase: (phase: EnginePhase) => void;
  signal: AbortSignal;
}

export interface EngineDeps {
  /** The files service, e.g. https://files.example.com (no trailing slash). */
  baseUrl: string;
  transport: Transport;
  /** The single-request upload of an older service. */
  legacy: (input: EngineInput, ctx: LegacyContext) => Promise<unknown>;
  /** Skip /api/uploads (the service is known to be older). */
  forceLegacy?: boolean;
  /** SHA-256 (hex) of a chunk for X-Chunk-SHA256, or null to send none. */
  hash?: (chunk: Blob) => Promise<string | null>;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  now?: () => number;
  isOffline?: () => boolean;
  waitOnline?: (signal: AbortSignal) => Promise<void>;
  /** S3 part URLs asked per call (the server allows 100). */
  partBatch?: number;
  /**
   * Telegram (MTProto) attaches a thumbnail to the document it sends: the JPEG to upload for this file, or null. Asked
   * only when the session answer says `acceptsThumbnail`, once, before the first chunk; best effort (see sendThumbnail).
   */
  thumbnail?: (input: EngineInput, signal: AbortSignal) => Promise<Blob | null>;
  /** How long the thumbnail may take before the upload goes on without it (ms). */
  thumbnailTimeoutMs?: number;
  /**
   * When the bucket refuses direct uploads (its CORS rules), files up to this size go through the service in one
   * request instead (the legacy upload); bigger ones fail with the CORS message.
   */
  corsFallbackMaxBytes?: number;
}

export type UploadFailureKind =
  /** Won't get better by trying again (the message says why). */
  | "fatal"
  /** Gave up after many tries; Retry may work later. */
  | "gave_up"
  /** The bucket refuses direct uploads from this site (its CORS rules). */
  | "cors";

/** An upload that ended without a file. */
export class UploadFailure extends Error {
  readonly kind: UploadFailureKind;
  readonly status?: number;
  readonly code?: string;
  /** Bytes the browser got out before the last try failed (a lost answer may still be stored). */
  readonly sent?: boolean;
  constructor(kind: UploadFailureKind, message: string, extra: { status?: number; code?: string; sent?: boolean } = {}) {
    super(message);
    this.name = "UploadFailure";
    this.kind = kind;
    this.status = extra.status;
    this.code = extra.code;
    this.sent = extra.sent;
  }
}

export const BUCKET_CORS_MESSAGE =
  "This storage's bucket doesn't allow uploads from AirSend yet. Ask an admin to set its CORS rules.";
export const BUCKET_CORS_HELP = "/docs/files-storage#bucket-cors";

/** A failed request, carried to the retry loop. */
class RequestFailed extends Error {
  constructor(readonly failure: Failure) {
    super(failure.type === "http" ? `HTTP ${failure.status}` : "network");
    this.name = "RequestFailed";
  }
}

function parseJson(text: string): any {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

function normalizeParts(raw: unknown): S3Part[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((p: any) => ({ partNumber: Number(p?.partNumber), etag: String(p?.etag ?? p?.ETag ?? ""), size: num(p?.size) }))
    .filter((p) => Number.isInteger(p.partNumber) && p.partNumber > 0 && p.etag);
}

/** The session fields of a POST /api/uploads or GET /api/uploads/:id answer. */
export function sessionFromAnswer(raw: any, previous?: UploadSession): UploadSession {
  const mode = (raw?.mode ?? previous?.mode) as UploadSession["mode"];
  const chunkSize = num(raw?.chunkSize) ?? num(raw?.partSize) ?? previous?.chunkSize ?? 8 * 1024 * 1024;
  const session: UploadSession = {
    uploadId: String(raw?.uploadId ?? previous?.uploadId ?? ""),
    mode,
    chunkSize,
    received: num(raw?.received) ?? 0,
    expiresAt: typeof raw?.expiresAt === "string" ? raw.expiresAt : previous?.expiresAt,
  };
  if (mode === "s3-direct" || mode === "s3-direct-single") {
    session.partCount = num(raw?.partCount) ?? previous?.partCount ?? 1;
    if (mode === "s3-direct") {
      session.parts = Array.isArray(raw?.uploadedParts) ? normalizeParts(raw.uploadedParts) : (previous?.parts ?? []);
      session.received = sumParts(session.parts);
    }
    const headers = raw?.headers && typeof raw.headers === "object" ? (raw.headers as Record<string, string>) : undefined;
    if (mode === "s3-direct-single") session.putHeaders = headers ?? previous?.putHeaders;
  }
  if (mode === "gdrive-direct") session.sessionUrl = typeof raw?.sessionUrl === "string" ? raw.sessionUrl : previous?.sessionUrl;
  return session;
}

const sumParts = (parts: S3Part[] | undefined) => (parts ?? []).reduce((n, p) => n + (p.size ?? 0), 0);

/** `bytes=0-N` → N + 1 (Google's 308 Range header); 0 when absent. */
export function rangeEnd(header: string | null): number | undefined {
  if (!header) return undefined;
  const m = /bytes=\d+-(\d+)/i.exec(header);
  return m ? Number(m[1]) + 1 : undefined;
}

/** Uploads one file. Resolves with the service's item JSON (same as the legacy upload) and how it went. */
export async function runUpload(
  input: EngineInput,
  deps: EngineDeps,
  hooks: EngineHooks,
  signal: AbortSignal,
): Promise<{ result: unknown; mode: UploadMode }> {
  const wait = deps.sleep ?? defaultSleep;
  const now = deps.now ?? Date.now;
  const offline = deps.isOffline ?? (() => false);
  const base = `${deps.baseUrl}/api/uploads`;
  const { file, size } = input;

  let session: UploadSession | undefined = input.session ? { ...input.session } : undefined;
  /** The presigned URL of a single PUT (create answer); short-lived, never stored. */
  let singleUrl: string | undefined;
  let needSync = !!session;
  let attempt = 0;
  let restarts = 0;
  let corsSuspect = 0;
  let lastMark = session?.received ?? 0;
  /** The session answer offered a thumbnail upload (Telegram MTProto); cleared once tried. Never persisted. */
  let thumbnailWanted = false;

  const setSession = (s: UploadSession | undefined) => {
    session = s;
    hooks.onSession?.(s ? { ...s, parts: s.parts ? [...s.parts] : undefined } : undefined);
  };
  const progress = (bytes: number) => hooks.onProgress?.(Math.max(0, Math.min(size, bytes)));
  const phase = (p: EnginePhase) => hooks.onPhase?.(p);

  async function call(step: UploadStep, req: HttpRequest, okStatuses: number[] = []): Promise<HttpResponse> {
    let res: HttpResponse;
    try {
      res = await deps.transport({ ...req, signal });
    } catch (err) {
      if (signal.aborted || isAbortError(err)) throw abortError(signal);
      if (err instanceof NetworkError) throw new RequestFailed({ type: "network", step, sent: err.sent });
      throw err;
    }
    if ((res.status >= 200 && res.status < 300) || okStatuses.includes(res.status)) return res;
    const body = parseJson(res.text);
    throw new RequestFailed({
      type: "http",
      step,
      status: res.status,
      code: typeof body?.code === "string" ? body.code : undefined,
      message: typeof body?.message === "string" ? body.message : typeof body?.error === "string" ? body.error : undefined,
      received: num(body?.received),
      json: !!body && typeof body === "object",
      retryAfterMs:
        parseRetryAfter(res.header("Retry-After"), now()) ??
        (num(body?.retryAfter) !== undefined ? Math.round((body.retryAfter as number) * 1000) : undefined),
    });
  }

  const ours = (extra: Record<string, string> = {}): Record<string, string> => ({
    [IDEMPOTENCY]: input.idempotencyKey,
    ...extra,
  });

  async function create(): Promise<{ result: unknown; mode: UploadMode } | null> {
    const t = input.target;
    const body: Record<string, unknown> = { name: input.name, size, mimeType: input.mimeType || "application/octet-stream" };
    const headers = ours({ "Content-Type": "application/json" });
    if (t.kind === "drive") {
      body.target = "drive";
      body.parentId = t.parentId;
      headers["X-Provider-Id"] = t.providerId;
      headers["X-Account-Id"] = t.accountId;
    } else {
      body.target = "workspace";
      body.workspace = { contextType: t.contextType, contextId: t.contextId, ...(t.messageId ? { messageId: t.messageId } : {}) };
    }
    const res = await call("create", { method: "POST", url: base, headers, body: JSON.stringify(body), credentials: true });
    const raw = parseJson(res.text);
    if (raw?.status === "complete") return { result: raw.result, mode: (raw.mode as UploadMode) ?? "proxy" };
    if (!raw?.uploadId || !raw?.mode) throw new UploadFailure("fatal", "The files service sent an unexpected answer.");
    singleUrl = typeof raw.url === "string" ? raw.url : undefined;
    // Only for a fresh session: an answer that already holds bytes (the same Idempotency-Key) is past its first chunk.
    thumbnailWanted = raw.acceptsThumbnail === true && !!deps.thumbnail && (num(raw.received) ?? 0) === 0;
    setSession(sessionFromAnswer(raw));
    return null;
  }

  const sessionUrl = (s: UploadSession, suffix = "") => `${base}/${encodeURIComponent(s.uploadId)}${suffix}`;

  async function status(s: UploadSession): Promise<any> {
    const res = await call("status", { method: "GET", url: sessionUrl(s), credentials: true });
    return parseJson(res.text) ?? {};
  }

  async function complete(s: UploadSession, body?: unknown): Promise<unknown> {
    phase({ phase: "saving" });
    const res = await call("complete", {
      method: "POST",
      url: sessionUrl(s, "/complete"),
      headers: ours({ "Content-Type": "application/json" }),
      body: JSON.stringify(body ?? {}),
      credentials: true,
    });
    return parseJson(res.text);
  }

  /**
   * PUT /api/uploads/:id/thumbnail: the document's thumbnail, before its first byte goes (Telegram sends it with the
   * document). Never fails the upload: no thumbnail in time, a refusal (409 too late, 413, 415, 501) or a dropped
   * connection all simply go on without one.
   */
  async function sendThumbnail(s: UploadSession): Promise<void> {
    thumbnailWanted = false;
    if (!deps.thumbnail) return;
    const limit = deps.thumbnailTimeoutMs ?? 5000;
    const local = new AbortController();
    const stop = () => local.abort();
    signal.addEventListener("abort", stop, { once: true });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          local.abort();
          resolve(null);
        }, limit);
      });
      const work = (async () => {
        const blob = await deps.thumbnail!(input, local.signal);
        if (!blob || local.signal.aborted) return null;
        await deps.transport({
          method: "PUT",
          url: sessionUrl(s, "/thumbnail"),
          headers: { "Content-Type": "image/jpeg" },
          body: blob,
          credentials: true,
          signal: local.signal,
        });
        return null;
      })().catch(() => null);
      await Promise.race([work, timeout]);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
    }
    if (signal.aborted) throw abortError(signal);
  }

  // ── proxy (Telegram) ──
  async function proxy(s: UploadSession): Promise<unknown> {
    if (thumbnailWanted && session!.received === 0) await sendThumbnail(s);
    if (needSync) {
      const head = await call("status", { method: "HEAD", url: sessionUrl(s), credentials: true });
      const offset = Number(head.header("Upload-Offset"));
      const received = Number.isFinite(offset) && head.header("Upload-Offset") !== null ? offset : num((await status(s)).received);
      setSession({ ...s, received: received ?? 0 });
      needSync = false;
    }
    progress(session!.received);
    while (session!.received < size) {
      const start = session!.received;
      const end = Math.min(start + s.chunkSize, size);
      const chunk = file.slice(start, end);
      const headers: Record<string, string> = {
        "Content-Range": `bytes ${start}-${end - 1}/${size}`,
        "Content-Type": "application/octet-stream",
      };
      const hash = deps.hash ? await deps.hash(chunk) : null;
      if (hash) headers["X-Chunk-SHA256"] = hash;
      const res = await call("chunk", {
        method: "PUT",
        url: sessionUrl(s),
        headers,
        body: chunk,
        credentials: true,
        onUploadProgress: (loaded) => progress(start + loaded),
      });
      const received = num(parseJson(res.text)?.received) ?? end;
      setSession({ ...session!, received });
      progress(received);
    }
    return complete(s);
  }

  // ── s3-direct (multipart, presigned parts) ──
  async function s3(s: UploadSession): Promise<unknown> {
    if (needSync || !s.parts) {
      const st = await status(s);
      if (st?.status === "complete" && st.result) return st.result;
      setSession(sessionFromAnswer(st, s));
      needSync = false;
    }
    const partSize = session!.chunkSize;
    const partCount = session!.partCount ?? Math.max(1, Math.ceil(size / partSize));
    const done = new Map((session!.parts ?? []).map((p) => [p.partNumber, p]));
    const missing: number[] = [];
    for (let n = 1; n <= partCount; n++) if (!done.has(n)) missing.push(n);
    progress(sumParts(session!.parts));
    const batch = Math.max(1, Math.min(100, deps.partBatch ?? 10));
    for (let i = 0; i < missing.length; i += batch) {
      const numbers = missing.slice(i, i + batch);
      const res = await call("parts", {
        method: "POST",
        url: sessionUrl(s, "/parts"),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partNumbers: numbers }),
        credentials: true,
      });
      const urls = new Map<number, string>();
      for (const p of parseJson(res.text)?.parts ?? []) if (p?.url) urls.set(Number(p.partNumber), String(p.url));
      for (const n of numbers) {
        const url = urls.get(n);
        if (!url) throw new RequestFailed({ type: "http", step: "parts", status: 500, message: "No URL for a part" });
        const start = (n - 1) * partSize;
        const end = Math.min(n * partSize, size);
        const before = sumParts(session!.parts);
        const put = await call("direct-put", {
          method: "PUT",
          url,
          body: file.slice(start, end),
          onUploadProgress: (loaded) => progress(before + loaded),
        });
        corsSuspect = 0;
        const etag = put.header("ETag");
        if (!etag) {
          throw new UploadFailure("cors", BUCKET_CORS_MESSAGE, { code: "etag_hidden" });
        }
        const parts = [...(session!.parts ?? []).filter((p) => p.partNumber !== n), { partNumber: n, etag, size: end - start }];
        parts.sort((a, b) => a.partNumber - b.partNumber);
        setSession({ ...session!, parts, received: sumParts(parts) });
        progress(sumParts(parts));
      }
    }
    return complete(s, { parts: (session!.parts ?? []).map(({ partNumber, etag }) => ({ partNumber, etag })) });
  }

  // ── s3-direct-single ──
  async function s3Single(s: UploadSession): Promise<unknown> {
    let url = needSync ? undefined : singleUrl;
    let headers = s.putHeaders;
    if (!url) {
      const res = await call("parts", {
        method: "POST",
        url: sessionUrl(s, "/parts"),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partNumbers: [1] }),
        credentials: true,
      });
      const entry = (parseJson(res.text)?.parts ?? []).find((p: any) => Number(p?.partNumber) === 1);
      url = typeof entry?.url === "string" ? entry.url : undefined;
      if (!url) throw new RequestFailed({ type: "http", step: "parts", status: 500, message: "No upload URL" });
      // Every header the URL was signed with (Content-Type, x-amz-meta-airsend-upload), exactly.
      if (entry?.headers && typeof entry.headers === "object") {
        headers = entry.headers as Record<string, string>;
        setSession({ ...session!, putHeaders: headers });
      }
    }
    singleUrl = undefined;
    needSync = false;
    progress(0);
    await call("direct-put", {
      method: "PUT",
      url,
      headers: headers ?? { "Content-Type": input.mimeType || "application/octet-stream" },
      body: file,
      onUploadProgress: (loaded) => progress(loaded),
    });
    corsSuspect = 0;
    setSession({ ...session!, received: size });
    progress(size);
    return complete(s);
  }

  // ── gdrive-direct (Google's resumable session) ──
  async function gdrive(s: UploadSession): Promise<unknown> {
    // A session known only by its id: GET answers its Google session URL too.
    if (!s.sessionUrl) {
      setSession(sessionFromAnswer(await status(s), s));
      s = session!;
    }
    const url = s.sessionUrl;
    if (!url) throw new RequestFailed({ type: "http", step: "status", status: 410, code: "upload_expired" });
    let driveFileId: string | undefined;
    /** What Google holds: from the service (it asks Google), e.g. when the Range header isn't readable here. */
    const askService = async () => {
      const st = await status(s);
      if (st?.status === "complete") return true;
      const received = num(st?.received) ?? 0;
      setSession({ ...session!, received, sessionUrl: typeof st?.sessionUrl === "string" ? st.sessionUrl : session!.sessionUrl });
      progress(received);
      return false;
    };
    if (needSync) {
      if (await askService()) return complete(s, {});
      needSync = false;
    }
    while (!driveFileId && session!.received < size) {
      const start = session!.received;
      const end = Math.min(start + s.chunkSize, size);
      const res = await call(
        "gdrive",
        {
          method: "PUT",
          url,
          headers: { "Content-Range": `bytes ${start}-${end - 1}/${size}` },
          body: file.slice(start, end),
          onUploadProgress: (loaded) => progress(start + loaded),
        },
        [308],
      );
      corsSuspect = 0;
      if (res.status === 308) {
        const received = rangeEnd(res.header("Range"));
        if (received === undefined) {
          if (await askService()) break;
        } else {
          setSession({ ...session!, received });
          progress(received);
        }
        continue;
      }
      driveFileId = String(parseJson(res.text)?.id ?? "") || undefined;
      setSession({ ...session!, received: size });
      progress(size);
    }
    return complete(s, driveFileId ? { driveFileId } : {});
  }

  /** Our service answers while the storage does not: the storage refuses this site (CORS). */
  async function serviceAnswers(s: UploadSession): Promise<boolean> {
    try {
      const res = await deps.transport({ method: "HEAD", url: sessionUrl(s), credentials: true, signal });
      return res.status > 0;
    } catch {
      return false;
    }
  }

  /** The bucket refuses this site: a small file goes through the service instead (after the session is aborted). */
  async function corsBlocked(code: string): Promise<{ result: unknown; mode: UploadMode }> {
    if (!deps.corsFallbackMaxBytes || size > deps.corsFallbackMaxBytes) {
      throw new UploadFailure("cors", BUCKET_CORS_MESSAGE, { code });
    }
    if (session) {
      // The session claims a chat message's file: release it first.
      await deps.transport({ method: "DELETE", url: sessionUrl(session), credentials: true, signal }).catch(() => undefined);
      setSession(undefined);
    }
    progress(0);
    const fallback = { ...input, idempotencyKey: `${input.idempotencyKey.slice(0, 120)}-proxy` };
    return { result: await deps.legacy(fallback, { onProgress: progress, onPhase: phase, signal }), mode: "legacy" };
  }

  for (;;) {
    if (signal.aborted) throw abortError(signal);
    try {
      if (deps.forceLegacy) {
        return { result: await deps.legacy(input, { onProgress: progress, onPhase: phase, signal }), mode: "legacy" };
      }
      if (!session) {
        const done = await create();
        if (done) {
          progress(size);
          return done;
        }
        needSync = false;
      }
      phase({ phase: "uploading" });
      const s = session!;
      const result =
        s.mode === "proxy"
          ? await proxy(s)
          : s.mode === "s3-direct"
            ? await s3(s)
            : s.mode === "s3-direct-single"
              ? await s3Single(s)
              : s.mode === "gdrive-direct"
                ? await gdrive(s)
                : (() => {
                    throw new UploadFailure("fatal", `Unknown upload mode "${s.mode}"`);
                  })();
      return { result, mode: s.mode };
    } catch (err) {
      if (signal.aborted || isAbortError(err)) throw abortError(signal);
      if (err instanceof UploadFailure && err.kind === "cors") return corsBlocked(err.code ?? "cors");
      if (!(err instanceof RequestFailed)) throw err;
      const f = err.failure;
      // Bytes got through since the last failure: the count of tries starts again.
      const mark = session?.received ?? 0;
      if (mark > lastMark) {
        attempt = 0;
        lastMark = mark;
      }
      // A direct PUT that never got out while our service answers: the bucket's CORS refuses this site.
      if (f.type === "network" && f.step === "direct-put" && !f.sent && session && !offline()) {
        if (await serviceAnswers(session)) {
          corsSuspect++;
          if (corsSuspect >= 2 && session.mode !== "gdrive-direct") return corsBlocked("cors");
        }
      }
      const d = decide(f, attempt);
      switch (d.action) {
        case "legacy":
          return { result: await deps.legacy(input, { onProgress: progress, onPhase: phase, signal }), mode: "legacy" };
        case "continue":
          // The server named its offset (proxy): carry on from there. Other modes ask what is stored (parts, Google).
          if (session?.mode === "proxy" && d.received !== undefined) {
            if (d.received <= session.received) {
              // No step forward: don't loop on it forever.
              attempt++;
              if (attempt > MAX_ATTEMPTS) throw gaveUp(f);
            }
            setSession({ ...session, received: d.received });
            needSync = false;
          } else {
            attempt++;
            if (attempt > MAX_ATTEMPTS) throw gaveUp(f);
            needSync = true;
          }
          continue;
        case "resync":
          attempt++;
          if (attempt > MAX_ATTEMPTS) throw gaveUp(f);
          needSync = true;
          continue;
        case "restart":
          restarts++;
          if (restarts > MAX_RESTARTS) throw new UploadFailure("gave_up", "The upload session keeps expiring. Try again later.");
          setSession(undefined);
          progress(0);
          lastMark = 0;
          continue;
        case "wait": {
          if (d.counts) {
            attempt++;
            if (attempt > MAX_ATTEMPTS) throw gaveUp(f);
          }
          if (offline() && deps.waitOnline) {
            phase({ phase: "offline" });
            await deps.waitOnline(signal);
          } else {
            phase({ phase: "retrying", retryAt: now() + d.delayMs, reason: d.reason, attempt });
            await wait(d.delayMs, signal);
          }
          needSync = !!session;
          continue;
        }
        case "fatal":
          throw new UploadFailure("fatal", d.message, {
            status: f.type === "http" ? f.status : undefined,
            code: d.code,
          });
      }
    }
  }
}

const IDEMPOTENCY = "Idempotency-Key";

function gaveUp(f: Failure): UploadFailure {
  if (f.type === "network") {
    return new UploadFailure("gave_up", "Can't reach the files service. The upload will continue when you retry.", {
      status: 0,
      code: "unreachable",
      sent: f.sent,
    });
  }
  return new UploadFailure("gave_up", f.message || "The files service is not available right now.", {
    status: f.status,
    code: f.code,
  });
}
