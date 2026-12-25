import assert from "node:assert/strict";
import { runUpload, UploadFailure, rangeEnd, type EngineDeps, type EngineInput } from "./engine";
import { NetworkError, type HttpRequest, type HttpResponse } from "./transport";
import type { UploadSession } from "./types";

// ── helpers ──

const MB = 1024 * 1024;
const BASE = "https://files.test";

function res(status: number, body?: unknown, headers: Record<string, string> = {}): HttpResponse {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return { status, header: (n) => lower[n.toLowerCase()] ?? null, text: body === undefined ? "" : JSON.stringify(body) };
}

type Handler = (req: HttpRequest, n: number) => HttpResponse | Promise<HttpResponse>;

/** A scripted service: every request is logged; `handler` answers it (or throws a NetworkError). */
function server(handler: Handler) {
  const log: HttpRequest[] = [];
  const transport = async (req: HttpRequest) => {
    log.push(req);
    if (req.signal?.aborted) {
      const e = new Error("aborted");
      e.name = "AbortError";
      throw e;
    }
    return handler(req, log.length);
  };
  return { log, transport };
}

const sleeps: number[] = [];
function deps(transport: EngineDeps["transport"], extra: Partial<EngineDeps> = {}): EngineDeps {
  return {
    baseUrl: BASE,
    transport,
    legacy: async () => ({ legacy: true }),
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    now: () => 1_000_000,
    ...extra,
  };
}

function input(size: number, extra: Partial<EngineInput> = {}): EngineInput {
  return {
    file: new Blob([new Uint8Array(size)]),
    name: "big.bin",
    size,
    mimeType: "application/octet-stream",
    target: { kind: "drive", providerId: "telegram", accountId: "acc-1", parentId: "root" },
    idempotencyKey: "key-1",
    ...extra,
  };
}

const sig = () => new AbortController().signal;
const isCreate = (r: HttpRequest) => r.method === "POST" && r.url === `${BASE}/api/uploads`;
const isComplete = (r: HttpRequest) => r.method === "POST" && r.url.endsWith("/complete");
const rangeOf = (r: HttpRequest) => r.headers?.["Content-Range"];
const startOf = (r: HttpRequest) => Number(/bytes (\d+)-/.exec(rangeOf(r) ?? "")?.[1]);

function proxyCreate(size: number, received = 0) {
  return res(201, { uploadId: "u1", mode: "proxy", size, chunkSize: 8 * MB, received, expiresAt: "2027-01-01T00:00:00Z", status: "uploading" });
}

const completeBody = { route: "/api/uploads/u1/complete", success: true, file: { id: "f1", name: "big.bin" } };

async function main() {
  assert.equal(rangeEnd("bytes=0-262143"), 262144);
  assert.equal(rangeEnd(null), undefined);

  // ── proxy: chunks in order with Content-Range, checksum, Idempotency-Key on create and complete ──
  {
    const size = 20 * MB;
    let stored = 0;
    const s = server((req) => {
      if (isCreate(req)) return proxyCreate(size);
      if (req.method === "PUT") {
        stored += (req.body as Blob).size;
        return res(200, { received: stored }, { "Upload-Offset": String(stored) });
      }
      if (isComplete(req)) return res(201, completeBody);
      throw new Error(`unexpected ${req.method} ${req.url}`);
    });
    const sessions: (UploadSession | undefined)[] = [];
    const progress: number[] = [];
    const out = await runUpload(
      input(size),
      deps(s.transport, { hash: async () => "ab".repeat(32) }),
      { onSession: (x) => sessions.push(x), onProgress: (b) => progress.push(b) },
      sig(),
    );
    assert.deepEqual(out, { result: completeBody, mode: "proxy" });
    const create = s.log[0];
    assert.equal(create.headers?.["Idempotency-Key"], "key-1");
    assert.equal(create.headers?.["X-Provider-Id"], "telegram");
    assert.equal(create.headers?.["X-Account-Id"], "acc-1");
    assert.deepEqual(JSON.parse(create.body as string), { name: "big.bin", size, mimeType: "application/octet-stream", target: "drive", parentId: "root" });
    const puts = s.log.filter((r) => r.method === "PUT");
    assert.deepEqual(puts.map(rangeOf), [`bytes 0-${8 * MB - 1}/${size}`, `bytes ${8 * MB}-${16 * MB - 1}/${size}`, `bytes ${16 * MB}-${size - 1}/${size}`]);
    assert.ok(puts.every((p) => p.headers?.["X-Chunk-SHA256"] === "ab".repeat(32) && p.credentials));
    assert.equal(s.log.at(-1)?.headers?.["Idempotency-Key"], "key-1");
    assert.equal(sessions.at(-1)?.received, size);
    assert.equal(progress.at(-1), size);
  }

  // ── workspace target: body carries the context; no storage headers ──
  {
    const s = server((req) => (isCreate(req) ? proxyCreate(10) : req.method === "PUT" ? res(200, { received: 10 }) : res(201, { id: "m1" })));
    await runUpload(
      input(10, { target: { kind: "workspace", contextType: "channel", contextId: "c1", messageId: "m1" } }),
      deps(s.transport),
      {},
      sig(),
    );
    const body = JSON.parse(s.log[0].body as string);
    assert.deepEqual(body.workspace, { contextType: "channel", contextId: "c1", messageId: "m1" });
    assert.equal(body.target, "workspace");
    assert.equal(s.log[0].headers?.["X-Provider-Id"], undefined);
  }

  // ── 409 offset_mismatch: carry on from the offset the server names (no wait) ──
  {
    const size = 24 * MB;
    sleeps.length = 0;
    let first = true;
    const s = server((req) => {
      if (isCreate(req)) return proxyCreate(size);
      if (req.method === "PUT") {
        const start = startOf(req);
        if (start === 8 * MB && first) {
          first = false;
          return res(409, { code: "offset_mismatch", received: 16 * MB });
        }
        return res(200, { received: start + (req.body as Blob).size });
      }
      return res(201, completeBody);
    });
    await runUpload(input(size), deps(s.transport), {}, sig());
    assert.deepEqual(s.log.filter((r) => r.method === "PUT").map(startOf), [0, 8 * MB, 16 * MB]);
    assert.deepEqual(sleeps, []);
  }

  // ── a dropped connection: back off, ask where it stands (HEAD), resume from there ──
  {
    const size = 16 * MB;
    sleeps.length = 0;
    let stored = 0;
    let dropped = false;
    const s = server((req) => {
      if (isCreate(req)) return proxyCreate(size);
      if (req.method === "HEAD") return res(200, undefined, { "Upload-Offset": String(stored) });
      if (req.method === "PUT") {
        if (startOf(req) === 8 * MB && !dropped) {
          dropped = true;
          throw new NetworkError(true);
        }
        stored = startOf(req) + (req.body as Blob).size;
        return res(200, { received: stored });
      }
      return res(201, completeBody);
    });
    const phases: string[] = [];
    await runUpload(input(size), deps(s.transport), { onPhase: (p) => phases.push(p.phase) }, sig());
    assert.deepEqual(sleeps, [1000]);
    assert.ok(phases.includes("retrying"));
    const methods = s.log.map((r) => r.method);
    assert.deepEqual(methods, ["POST", "PUT", "PUT", "HEAD", "PUT", "POST"]);
    assert.equal(startOf(s.log[4]), 8 * MB);
  }

  // ── 429 honours Retry-After and doesn't count toward giving up; 5xx backs off ──
  {
    const size = 8 * MB;
    sleeps.length = 0;
    let n = 0;
    const s = server((req) => {
      if (isCreate(req)) return proxyCreate(size);
      if (req.method === "HEAD") return res(200, undefined, { "Upload-Offset": "0" });
      if (req.method === "PUT") {
        n++;
        if (n === 1) return res(429, { code: "rate_limited" }, { "Retry-After": "7" });
        if (n === 2) return res(503, { message: "busy" });
        if (n === 3) return res(409, { code: "upload_in_progress" }, { "Retry-After": "3" });
        return res(200, { received: size });
      }
      return res(201, completeBody);
    });
    await runUpload(input(size), deps(s.transport), {}, sig());
    assert.deepEqual(sleeps, [7000, 1000, 3000]);
  }

  // ── 410 expired: a new session with the same key, from 0 ──
  {
    const size = 16 * MB;
    let creates = 0;
    const s = server((req) => {
      if (isCreate(req)) {
        creates++;
        return res(201, { uploadId: `u${creates}`, mode: "proxy", chunkSize: 8 * MB, received: 0 });
      }
      if (req.method === "PUT") {
        if (req.url.endsWith("/u1") && startOf(req) === 8 * MB) return res(410, { code: "upload_expired" });
        return res(200, { received: startOf(req) + (req.body as Blob).size });
      }
      return res(201, completeBody);
    });
    const progress: number[] = [];
    await runUpload(input(size), deps(s.transport), { onProgress: (b) => progress.push(b) }, sig());
    assert.equal(creates, 2);
    assert.ok(s.log.filter(isCreate).every((r) => r.headers?.["Idempotency-Key"] === "key-1"));
    assert.ok(progress.includes(0));
    assert.ok(s.log.at(-1)?.url.endsWith("/u2/complete"));
  }

  // ── resume an earlier session: HEAD first, then only what is missing ──
  {
    const size = 24 * MB;
    const s = server((req) => {
      if (req.method === "HEAD") return res(200, undefined, { "Upload-Offset": String(16 * MB) });
      if (req.method === "PUT") return res(200, { received: size });
      if (isComplete(req)) return res(201, completeBody);
      throw new Error(`unexpected ${req.method} ${req.url}`);
    });
    const session: UploadSession = { uploadId: "u1", mode: "proxy", chunkSize: 8 * MB, received: 8 * MB };
    await runUpload(input(size, { session }), deps(s.transport), {}, sig());
    assert.deepEqual(s.log.map((r) => r.method), ["HEAD", "PUT", "POST"]);
    assert.equal(startOf(s.log[1]), 16 * MB);
  }

  // ── an older service: /api/uploads is a 404 → the single-request upload ──
  {
    const s = server(() => ({ status: 404, header: () => null, text: "404 Not Found" }));
    let legacyCalls = 0;
    const out = await runUpload(
      input(100),
      deps(s.transport, {
        legacy: async () => {
          legacyCalls++;
          return { file: { id: "legacy" } };
        },
      }),
      {},
      sig(),
    );
    assert.equal(legacyCalls, 1);
    assert.deepEqual(out, { result: { file: { id: "legacy" } }, mode: "legacy" });
  }
  // 501 resumable_unsupported also → legacy; forceLegacy skips /api/uploads entirely.
  {
    const s = server(() => res(501, { code: "resumable_unsupported" }));
    assert.equal((await runUpload(input(100), deps(s.transport), {}, sig())).mode, "legacy");
    const t = server(() => {
      throw new Error("must not be called");
    });
    assert.equal((await runUpload(input(100), deps(t.transport, { forceLegacy: true }), {}, sig())).mode, "legacy");
    assert.equal(t.log.length, 0);
  }

  // ── a JSON 404 is the new service ("Parent folder not found"): shown, not a fallback ──
  {
    const s = server(() => res(404, { success: false, message: "Parent folder not found" }));
    await assert.rejects(
      runUpload(input(100), deps(s.transport), {}, sig()),
      (e: unknown) => e instanceof UploadFailure && e.kind === "fatal" && e.message === "Parent folder not found",
    );
  }

  // ── a repeat create that answers "complete" (the earlier try finished) ──
  {
    const s = server(() => res(200, { uploadId: "u1", mode: "proxy", status: "complete", result: completeBody }, { "Idempotent-Replayed": "true" }));
    const out = await runUpload(input(100), deps(s.transport), {}, sig());
    assert.deepEqual(out.result, completeBody);
    assert.equal(s.log.length, 1);
  }

  // ── fatal answers are not retried ──
  {
    const s = server(() => res(413, { message: "Too large for this storage" }));
    await assert.rejects(
      runUpload(input(100), deps(s.transport), {}, sig()),
      (e: unknown) => e instanceof UploadFailure && e.kind === "fatal" && e.status === 413 && e.message === "Too large for this storage",
    );
  }

  // ── gives up after MAX_ATTEMPTS failures in a row without progress ──
  {
    sleeps.length = 0;
    const s = server(() => {
      throw new NetworkError(false);
    });
    await assert.rejects(
      runUpload(input(100), deps(s.transport), {}, sig()),
      (e: unknown) => e instanceof UploadFailure && e.kind === "gave_up" && e.code === "unreachable",
    );
    assert.equal(sleeps.length, 8);
    assert.deepEqual(sleeps.slice(0, 6), [1000, 2000, 4000, 8000, 16000, 30000]);
  }

  // ── offline: waits for the connection instead of counting tries ──
  {
    let online = false;
    let waited = 0;
    let n = 0;
    const s = server((req) => {
      if (isCreate(req)) {
        n++;
        if (n === 1) throw new NetworkError(false);
        return proxyCreate(10);
      }
      if (req.method === "PUT") return res(200, { received: 10 });
      return res(201, completeBody);
    });
    await runUpload(
      input(10),
      deps(s.transport, {
        isOffline: () => !online,
        waitOnline: async () => {
          waited++;
          online = true;
        },
      }),
      {},
      sig(),
    );
    assert.equal(waited, 1);
  }

  // ── pause / cancel: an abort ends the run with AbortError ──
  {
    const controller = new AbortController();
    const s = server((req) => {
      if (isCreate(req)) return proxyCreate(16 * MB);
      controller.abort();
      throw new NetworkError(true);
    });
    await assert.rejects(runUpload(input(16 * MB), deps(s.transport), {}, controller.signal), (e: Error) => e.name === "AbortError");
  }

  // ── s3-direct: presigned parts in batches, straight to S3 (no cookies), ETags to complete ──
  {
    const size = 20 * MB;
    const s = server((req) => {
      if (isCreate(req)) return res(201, { uploadId: "s1", mode: "s3-direct", size, partSize: 8 * MB, partCount: 3, uploadedParts: [] });
      if (req.url.endsWith("/parts")) {
        const { partNumbers } = JSON.parse(req.body as string);
        return res(200, { parts: partNumbers.map((n: number) => ({ partNumber: n, url: `https://bucket.test/p${n}?sig=x`, expiresAt: "x" })) });
      }
      if (req.url.startsWith("https://bucket.test/")) return res(200, undefined, { ETag: `"etag-${req.url.slice(21, 22)}"` });
      if (isComplete(req)) return res(201, completeBody);
      throw new Error(`unexpected ${req.method} ${req.url}`);
    });
    const sessions: (UploadSession | undefined)[] = [];
    await runUpload(input(size), deps(s.transport, { partBatch: 2 }), { onSession: (x) => sessions.push(x) }, sig());
    const partCalls = s.log.filter((r) => r.url.endsWith("/parts")).map((r) => JSON.parse(r.body as string).partNumbers);
    assert.deepEqual(partCalls, [[1, 2], [3]]);
    const direct = s.log.filter((r) => r.url.startsWith("https://bucket.test/"));
    assert.equal(direct.length, 3);
    assert.ok(direct.every((r) => !r.credentials && r.method === "PUT"));
    assert.deepEqual(direct.map((r) => (r.body as Blob).size), [8 * MB, 8 * MB, 4 * MB]);
    assert.deepEqual(JSON.parse(s.log.at(-1)!.body as string), {
      parts: [
        { partNumber: 1, etag: '"etag-1"' },
        { partNumber: 2, etag: '"etag-2"' },
        { partNumber: 3, etag: '"etag-3"' },
      ],
    });
    // what is persisted: parts and offsets, never the presigned URLs
    const last = sessions.at(-1)!;
    assert.equal(last.received, size);
    assert.ok(!JSON.stringify(sessions).includes("bucket.test"));
  }

  // ── s3-direct resume: the stored parts come from GET (S3's ListParts), only the rest is sent ──
  {
    const size = 20 * MB;
    const s = server((req) => {
      if (req.method === "GET") {
        return res(200, { uploadId: "s1", mode: "s3-direct", size, partSize: 8 * MB, partCount: 3, status: "uploading", uploadedParts: [{ partNumber: 1, etag: '"e1"', size: 8 * MB }, { partNumber: 3, etag: '"e3"', size: 4 * MB }] });
      }
      if (req.url.endsWith("/parts")) return res(200, { parts: [{ partNumber: 2, url: "https://bucket.test/p2" }] });
      if (req.url.startsWith("https://bucket.test/")) return res(200, undefined, { ETag: '"e2"' });
      return res(201, completeBody);
    });
    const session: UploadSession = { uploadId: "s1", mode: "s3-direct", chunkSize: 8 * MB, partCount: 3, received: 0, parts: [] };
    await runUpload(input(size, { session }), deps(s.transport), {}, sig());
    assert.deepEqual(JSON.parse(s.log[1].body as string), { partNumbers: [2] });
    assert.deepEqual(JSON.parse(s.log.at(-1)!.body as string).parts.map((p: { partNumber: number }) => p.partNumber), [1, 2, 3]);
  }

  // ── an expired part URL (403 from S3): fresh URLs, the part again ──
  {
    let puts = 0;
    const s = server((req) => {
      if (isCreate(req)) return res(201, { uploadId: "s1", mode: "s3-direct", partSize: 8 * MB, partCount: 1, uploadedParts: [] });
      if (req.method === "GET") return res(200, { mode: "s3-direct", partSize: 8 * MB, partCount: 1, uploadedParts: [] });
      if (req.url.endsWith("/parts")) return res(200, { parts: [{ partNumber: 1, url: "https://bucket.test/p1" }] });
      if (req.url.startsWith("https://bucket.test/")) return ++puts === 1 ? res(403, undefined) : res(200, undefined, { ETag: '"e1"' });
      return res(201, completeBody);
    });
    await runUpload(input(MB), deps(s.transport), {}, sig());
    assert.equal(puts, 2);
    assert.equal(s.log.filter((r) => r.url.endsWith("/parts")).length, 2);
  }

  // ── the bucket's CORS hides ETag (or refuses the site): the CORS message, not a generic error ──
  {
    const s = server((req) => {
      if (isCreate(req)) return res(201, { uploadId: "s1", mode: "s3-direct", partSize: 8 * MB, partCount: 1, uploadedParts: [] });
      if (req.url.endsWith("/parts")) return res(200, { parts: [{ partNumber: 1, url: "https://bucket.test/p1" }] });
      return res(200, undefined);
    });
    await assert.rejects(runUpload(input(MB), deps(s.transport), {}, sig()), (e: unknown) => e instanceof UploadFailure && e.kind === "cors");
    const t = server((req) => {
      if (isCreate(req)) return res(201, { uploadId: "s1", mode: "s3-direct", partSize: 8 * MB, partCount: 1, uploadedParts: [] });
      if (req.method === "GET") return res(200, { mode: "s3-direct", partSize: 8 * MB, partCount: 1, uploadedParts: [] });
      if (req.method === "HEAD") return res(200, undefined, {});
      if (req.url.endsWith("/parts")) return res(200, { parts: [{ partNumber: 1, url: "https://bucket.test/p1" }] });
      throw new NetworkError(false); // the preflight is refused
    });
    await assert.rejects(runUpload(input(MB), deps(t.transport), {}, sig()), (e: unknown) => e instanceof UploadFailure && e.kind === "cors");
  }

  // ── the bucket refuses the site, a small file: the session is released and the file goes in one request ──
  {
    const s = server((req) => {
      if (isCreate(req)) return res(201, { uploadId: "s1", mode: "s3-direct", partSize: 8 * MB, partCount: 1, uploadedParts: [] });
      if (req.url.endsWith("/parts")) return res(200, { parts: [{ partNumber: 1, url: "https://bucket.test/p1" }] });
      if (req.method === "DELETE") return res(200, { success: true });
      return res(200, undefined); // ETag not exposed
    });
    const keys: string[] = [];
    const out = await runUpload(
      input(MB),
      deps(s.transport, {
        corsFallbackMaxBytes: 100 * MB,
        legacy: async (i) => {
          keys.push(i.idempotencyKey);
          return { file: { id: "via-service" } };
        },
      }),
      {},
      sig(),
    );
    assert.deepEqual(out, { result: { file: { id: "via-service" } }, mode: "legacy" });
    assert.ok(s.log.some((r) => r.method === "DELETE" && r.url.endsWith("/api/uploads/s1")));
    assert.deepEqual(keys, ["key-1-proxy"]);
    // too big for one request: the CORS message
    await assert.rejects(
      runUpload(input(2 * MB), deps(s.transport, { corsFallbackMaxBytes: MB }), {}, sig()),
      (e: unknown) => e instanceof UploadFailure && e.kind === "cors",
    );
  }

  // ── s3-direct-single after a reload: a fresh URL with the headers it was signed with ──
  {
    const signed = { "Content-Type": "image/png", "x-amz-meta-airsend-upload": "s9" };
    const s = server((req) => {
      if (req.url.endsWith("/parts")) return res(200, { parts: [{ partNumber: 1, url: "https://bucket.test/one2", headers: signed }] });
      if (req.url === "https://bucket.test/one2") return res(200, undefined, { ETag: '"x"' });
      return res(201, completeBody);
    });
    const session: UploadSession = { uploadId: "s9", mode: "s3-direct-single", chunkSize: 100, partCount: 1, received: 0 };
    await runUpload(input(100, { session }), deps(s.transport), {}, sig());
    assert.deepEqual(s.log[1].headers, signed);
  }

  // ── s3-direct-single: one presigned PUT with the signed headers, then complete ──
  {
    const s = server((req) => {
      if (isCreate(req)) return res(201, { uploadId: "s9", mode: "s3-direct-single", partSize: 100, partCount: 1, url: "https://bucket.test/one", headers: { "Content-Type": "image/png" } });
      if (req.url === "https://bucket.test/one") return res(200, undefined, { ETag: '"x"' });
      return res(201, completeBody);
    });
    const sessions: (UploadSession | undefined)[] = [];
    await runUpload(input(100, { mimeType: "image/png" }), deps(s.transport), { onSession: (x) => sessions.push(x) }, sig());
    assert.deepEqual(s.log.map((r) => r.url), [`${BASE}/api/uploads`, "https://bucket.test/one", `${BASE}/api/uploads/s9/complete`]);
    assert.deepEqual(s.log[1].headers, { "Content-Type": "image/png" });
    assert.ok(!JSON.stringify(sessions).includes("bucket.test"));
  }

  // ── gdrive-direct: chunks to Google's session (308 + Range), its file id to complete ──
  {
    const size = 20 * MB;
    const s = server((req) => {
      if (isCreate(req)) return res(201, { uploadId: "g1", mode: "gdrive-direct", sessionUrl: "https://upload.google.test/s1", chunkSize: 8 * MB });
      if (req.url === "https://upload.google.test/s1") {
        const end = startOf(req) + (req.body as Blob).size;
        return end < size ? res(308, undefined, { Range: `bytes=0-${end - 1}` }) : res(200, { id: "drive-file-1" });
      }
      return res(201, completeBody);
    });
    await runUpload(input(size), deps(s.transport), {}, sig());
    const google = s.log.filter((r) => r.url.startsWith("https://upload.google.test"));
    assert.equal(google.length, 3);
    assert.ok(google.every((r) => !r.credentials));
    assert.deepEqual(JSON.parse(s.log.at(-1)!.body as string), { driveFileId: "drive-file-1" });
  }

  // ── gdrive resume: the service says what Google holds (GET), then the rest goes to Google ──
  {
    const size = 16 * MB;
    const s = server((req) => {
      if (req.method === "GET") return res(200, { mode: "gdrive-direct", status: "uploading", received: 8 * MB, sessionUrl: "https://upload.google.test/s1" });
      if (req.url.startsWith("https://upload.google.test")) return res(201, { id: "d2" });
      return res(201, completeBody);
    });
    const session: UploadSession = { uploadId: "g1", mode: "gdrive-direct", chunkSize: 8 * MB, received: 0, sessionUrl: "https://upload.google.test/s1" };
    await runUpload(input(size, { session }), deps(s.transport), {}, sig());
    assert.equal(rangeOf(s.log[1]), `bytes ${8 * MB}-${size - 1}/${size}`);
    assert.deepEqual(JSON.parse(s.log.at(-1)!.body as string), { driveFileId: "d2" });
  }

  // ── gdrive: a 308 whose Range header isn't readable here → ask the service ──
  {
    const size = 16 * MB;
    let gets = 0;
    const s = server((req) => {
      if (isCreate(req)) return res(201, { uploadId: "g1", mode: "gdrive-direct", sessionUrl: "https://upload.google.test/s1", chunkSize: 8 * MB });
      if (req.method === "GET") {
        gets++;
        return res(200, { mode: "gdrive-direct", status: "uploading", received: 8 * MB });
      }
      if (req.url.startsWith("https://upload.google.test")) return startOf(req) === 0 ? res(308, undefined) : res(200, { id: "d3" });
      return res(201, completeBody);
    });
    await runUpload(input(size), deps(s.transport), {}, sig());
    assert.equal(gets, 1);
    assert.deepEqual(s.log.filter((r) => r.url.startsWith("https://upload.google")).map(startOf), [0, 8 * MB]);
  }

  // ── complete answering "incomplete" (Telegram lost pieces): resend from the offset it names ──
  {
    const size = 16 * MB;
    let completes = 0;
    const s = server((req) => {
      if (isCreate(req)) return proxyCreate(size);
      if (req.method === "PUT") return res(200, { received: startOf(req) + (req.body as Blob).size });
      completes++;
      return completes === 1 ? res(409, { code: "offset_mismatch", received: 8 * MB }) : res(201, completeBody);
    });
    await runUpload(input(size), deps(s.transport), {}, sig());
    assert.deepEqual(s.log.filter((r) => r.method === "PUT").map(startOf), [0, 8 * MB, 8 * MB]);
  }

  // ── Telegram thumbnail: offered by the session answer, PUT once before the first chunk; any refusal goes on ──
  {
    const size = 10;
    for (const thumbStatus of [200, 409, 501]) {
      const s = server((req) => {
        if (isCreate(req)) return res(201, { uploadId: "u1", mode: "proxy", size, chunkSize: 8 * MB, received: 0, status: "uploading", acceptsThumbnail: true });
        if (req.method === "PUT" && req.url.endsWith("/thumbnail")) return res(thumbStatus, thumbStatus === 200 ? { attached: true } : { code: "thumbnail_too_late" });
        if (req.method === "PUT") return res(200, { received: size });
        return res(201, completeBody);
      });
      const asked: string[] = [];
      const out = await runUpload(
        input(size, { mimeType: "image/png", name: "a.png" }),
        deps(s.transport, { thumbnail: async (i) => (asked.push(i.name), new Blob([new Uint8Array(3)], { type: "image/jpeg" })) }),
        {},
        sig(),
      );
      assert.deepEqual(out, { result: completeBody, mode: "proxy" });
      assert.deepEqual(asked, ["a.png"]);
      const urls = s.log.map((r) => `${r.method} ${r.url.replace(BASE, "")}`);
      assert.deepEqual(urls, ["POST /api/uploads", "PUT /api/uploads/u1/thumbnail", "PUT /api/uploads/u1", "POST /api/uploads/u1/complete"]);
      const thumb = s.log[1];
      assert.equal(thumb.headers?.["Content-Type"], "image/jpeg");
      assert.equal(thumb.credentials, true);
    }
  }

  // ── Telegram thumbnail: not offered, or no thumbnail made, or too slow: no PUT, the upload goes on ──
  {
    const size = 10;
    const run = async (accepts: boolean, thumbnail: EngineDeps["thumbnail"], timeout?: number) => {
      const s = server((req) => {
        if (isCreate(req)) return res(201, { uploadId: "u1", mode: "proxy", size, chunkSize: 8 * MB, received: 0, status: "uploading", acceptsThumbnail: accepts });
        if (req.method === "PUT" && req.url.endsWith("/thumbnail")) return res(200, { attached: true });
        if (req.method === "PUT") return res(200, { received: size });
        return res(201, completeBody);
      });
      await runUpload(input(size), deps(s.transport, { thumbnail, thumbnailTimeoutMs: timeout }), {}, sig());
      return s.log.filter((r) => r.url.endsWith("/thumbnail")).length;
    };
    let called = 0;
    assert.equal(await run(false, async () => (called++, new Blob(["x"]))), 0);
    assert.equal(called, 0, "not offered: nothing is drawn");
    assert.equal(await run(true, async () => null), 0);
    assert.equal(await run(true, (_i, signal) => new Promise((resolve) => signal.addEventListener("abort", () => resolve(null))), 20), 0, "too slow: given up");
    // a thumbnail that throws doesn't fail the upload
    assert.equal(await run(true, async () => { throw new Error("decode"); }), 0);
  }

  console.log("engine.test: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
