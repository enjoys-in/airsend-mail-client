import assert from "node:assert/strict";
import { UploadCancelled, UploadManager } from "./manager";
import type { HttpRequest, HttpResponse } from "./transport";

const res = (status: number, body?: unknown, headers: Record<string, string> = {}): HttpResponse => ({
  status,
  header: (n) => headers[n] ?? null,
  text: body === undefined ? "" : JSON.stringify(body),
});

const tick = () => new Promise((r) => setTimeout(r, 0));
async function until(cond: () => boolean, what: string) {
  for (let i = 0; i < 200; i++) {
    if (cond()) return;
    await tick();
  }
  throw new Error(`timed out waiting for ${what}`);
}

/** A proxy-mode service whose chunk PUTs wait until released. */
function service() {
  const log: HttpRequest[] = [];
  const held: { req: HttpRequest; release: () => void }[] = [];
  let n = 0;
  const transport = (req: HttpRequest): Promise<HttpResponse> => {
    log.push(req);
    if (req.method === "POST" && req.url.endsWith("/api/uploads")) {
      const body = JSON.parse(req.body as string);
      n++;
      return Promise.resolve(res(201, { uploadId: `u${n}`, mode: "proxy", chunkSize: 1024, received: 0, size: body.size }));
    }
    if (req.method === "PUT") {
      return new Promise((resolve, reject) => {
        const entry = { req, release: () => resolve(res(200, { received: (req.body as Blob).size })) };
        held.push(entry);
        req.signal?.addEventListener("abort", () => {
          const e = new Error("aborted");
          e.name = "AbortError";
          reject(e);
        });
      });
    }
    if (req.method === "HEAD") return Promise.resolve(res(200, undefined, { "Upload-Offset": "0" }));
    if (req.method === "DELETE") return Promise.resolve(res(200, { success: true }));
    if (req.url.endsWith("/complete")) return Promise.resolve(res(201, { id: req.url.split("/").at(-2) }));
    return Promise.resolve(res(500));
  };
  return { log, held, transport };
}

const drive = (accountId: string) => ({ kind: "drive" as const, providerId: "telegram", accountId, parentId: "root" });
const file = (size = 100) => new Blob([new Uint8Array(size)]);

async function main() {
  // ── two files at a time per storage; another storage has its own two ──
  {
    const s = service();
    const m = new UploadManager(s.transport, async () => true);
    const a = [1, 2, 3].map((i) => m.enqueue({ file: file(), name: `a${i}`, target: drive("A"), source: "files", idempotencyKey: `ka${i}`, persist: false }));
    const b = m.enqueue({ file: file(), name: "b1", target: drive("B"), source: "files", idempotencyKey: "kb1", persist: false });
    await until(() => s.held.length === 3, "3 chunks in flight");
    const statuses = () => m.getSnapshot().uploads.map((u) => `${u.name}:${u.status}`);
    assert.deepEqual(statuses(), ["a1:uploading", "a2:uploading", "a3:queued", "b1:uploading"]);
    assert.equal(m.getSnapshot().active, 4);
    s.held.shift()!.release();
    assert.deepEqual(await a[0].done, { id: "u1" });
    await until(() => s.held.length === 3, "a3 started");
    assert.deepEqual(s.held.map((h) => h.req.url.split("/").at(-1)), ["u2", "u3", "u4"]);
    for (const h of s.held.splice(0)) h.release();
    await Promise.all([a[1].done, a[2].done, b.done]);
    assert.ok(m.getSnapshot().uploads.every((u) => u.status === "done"));
    m.clearFinished();
    assert.equal(m.getSnapshot().uploads.length, 0);
  }

  // ── pause keeps the page waiting; resume asks where it stands (HEAD) and finishes ──
  {
    const s = service();
    const m = new UploadManager(s.transport, async () => true);
    const h = m.enqueue({ file: file(), target: drive("A"), source: "files", idempotencyKey: "k1", persist: false });
    await until(() => s.held.length === 1, "chunk");
    m.pause(h.id);
    await until(() => m.getSnapshot().uploads[0].status === "paused", "paused");
    s.held.length = 0;
    await m.resume(h.id);
    await until(() => s.held.length === 1, "chunk after resume");
    assert.equal(s.log.filter((r) => r.method === "HEAD").length, 1);
    assert.equal(s.log.filter((r) => r.method === "POST" && r.url.endsWith("/api/uploads")).length, 1);
    s.held.shift()!.release();
    assert.deepEqual(await h.done, { id: "u1" });
  }

  // ── cancel aborts the server session (DELETE) and rejects the waiting page ──
  {
    const s = service();
    const m = new UploadManager(s.transport, async () => true);
    const h = m.enqueue({ file: file(), target: drive("A"), source: "files", idempotencyKey: "k1", persist: false });
    await until(() => s.held.length === 1, "chunk");
    m.cancel(h.id);
    await assert.rejects(h.done, (e) => e instanceof UploadCancelled);
    await until(() => s.log.some((r) => r.method === "DELETE"), "DELETE");
    assert.ok(s.log.find((r) => r.method === "DELETE")!.url.endsWith("/api/uploads/u1"));
    assert.equal(m.getSnapshot().uploads.length, 0);
  }

  // ── a page that owns the upload (chat) cancels it its own way ──
  {
    const s = service();
    const m = new UploadManager(s.transport, async () => true);
    let ownerCancelled = 0;
    const h = m.enqueue({
      file: file(),
      target: { kind: "workspace", contextType: "channel", contextId: "c", messageId: "m" },
      source: "chat",
      idempotencyKey: "k1",
      persist: false,
      onUserCancel: () => {
        ownerCancelled++;
        m.cancelFromOwner(h.id);
      },
    });
    await until(() => s.held.length === 1, "chunk");
    m.cancel(h.id);
    assert.equal(ownerCancelled, 1);
    await assert.rejects(h.done, (e) => e instanceof UploadCancelled);
  }

  // ── the same logical upload again (same key) is the same row, not a second upload ──
  {
    const s = service();
    const m = new UploadManager(s.transport, async () => true);
    const first = m.enqueue({ file: file(), target: drive("A"), source: "files", idempotencyKey: "same", persist: false });
    const again = m.enqueue({ file: file(), target: drive("A"), source: "files", idempotencyKey: "same", persist: false });
    assert.equal(first.id, again.id);
    assert.equal(m.getSnapshot().uploads.length, 1);
    await until(() => s.held.length === 1, "chunk");
    s.held.shift()!.release();
    assert.deepEqual(await first.done, await again.done);
  }

  // ── a failure is shown; Retry continues; nobody waits any more → reported as unattended ──
  {
    let fail = true;
    const base = service();
    const transport = (req: HttpRequest) => (fail && req.method === "PUT" ? Promise.resolve(res(400, { message: "bad" })) : base.transport(req));
    const m = new UploadManager(transport, async () => true);
    const events: boolean[] = [];
    m.onCompleted((e) => events.push(e.unattended));
    const h = m.enqueue({ file: file(), target: drive("A"), source: "files", idempotencyKey: "k", persist: false });
    await assert.rejects(h.done, (e: Error) => e.message === "bad");
    assert.equal(m.getSnapshot().uploads[0].status, "failed");
    assert.equal(m.getSnapshot().uploads[0].error, "bad");
    fail = false;
    m.retry(h.id);
    await until(() => base.held.length === 1, "retried chunk");
    base.held.shift()!.release();
    await until(() => events.length === 1, "completed");
    assert.deepEqual(events, [true]);
  }

  // ── leaving: nothing running → go ahead; running → ask, and remember the answer ──
  {
    const s = service();
    const m = new UploadManager(s.transport, async () => true);
    assert.equal(await m.confirmLeave("signout"), "continue");
    m.enqueue({ file: file(), target: drive("A"), source: "files", idempotencyKey: "k", persist: false }).done.catch(() => undefined);
    await until(() => s.held.length === 1, "chunk");
    const asked = m.confirmLeave("signout");
    assert.deepEqual(m.getSnapshot().leave, { kind: "signout", active: 1 });
    m.answerLeave("stay");
    assert.equal(await asked, "stay");
    assert.equal(m.unloadAllowed, false);
    const again = m.confirmLeave("clear");
    m.answerLeave("discard");
    assert.equal(await again, "discard");
    assert.equal(m.unloadAllowed, true);
    await m.discardAll();
    assert.equal(m.getSnapshot().uploads.length, 0);
    await until(() => s.log.some((r) => r.method === "DELETE"), "DELETE on discard");
  }

  // ── an older service (no Idempotency-Key support): straight to the single-request upload ──
  {
    const log: HttpRequest[] = [];
    const m = new UploadManager(async (req) => {
      log.push(req);
      return res(201, { success: true, file: { id: "old" } });
    }, async () => false);
    const h = m.enqueue({ file: new File([new Uint8Array(10)], "x.txt"), target: drive("A"), source: "files", idempotencyKey: "k", persist: false });
    assert.deepEqual(await h.done, { success: true, file: { id: "old" } });
    assert.equal(log.length, 1);
    assert.ok(log[0].url.includes("/api/files/upload?parentId=root"));
    assert.equal(log[0].headers?.["Idempotency-Key"], undefined);
  }

  console.log("manager.test: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
