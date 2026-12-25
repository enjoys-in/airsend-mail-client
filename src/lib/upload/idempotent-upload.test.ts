import assert from "node:assert/strict";
import {
  forgetUploadKey,
  idempotencySupported,
  keyForUpload,
  newIdempotencyKey,
  parseRetryAfter,
  resetIdempotencySupport,
  runIdempotentUpload,
  uploadFingerprint,
  type UploadFailureKind,
} from "./idempotent-upload";

class Fail extends Error {
  constructor(readonly kind: UploadFailureKind, readonly retryAfterMs?: number) {
    super(kind);
  }
}

const noSleep = async () => undefined;
const classify = (e: unknown) => (e instanceof Fail ? e.kind : "fatal");

/** A scripted server: each try takes the next outcome; records the key each try sent. */
function script(outcomes: (UploadFailureKind | "ok")[]) {
  const keys: (string | null)[] = [];
  const attempt = async (key: string | null) => {
    keys.push(key);
    const next = outcomes.shift();
    if (next === undefined) throw new Error("unexpected extra try");
    if (next === "ok") return { id: "file-1" };
    throw new Fail(next, next === "in_progress" ? 1500 : undefined);
  };
  return { keys, attempt };
}

async function main() {
  // uuid v4
  assert.match(newIdempotencyKey(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  // the 29 s case: the answer is lost, the retry (same key) gets the stored file back
  {
    const s = script(["lost", "ok"]);
    const states: string[] = [];
    const out = await runIdempotentUpload({ key: "K", useKey: true, attempt: s.attempt, classify, sleep: noSleep, onState: (x) => states.push(x) });
    assert.deepEqual(out, { id: "file-1" });
    assert.deepEqual(s.keys, ["K", "K"], "every retry sends the same key");
    assert.deepEqual(states, ["reconnecting"]);
  }

  // 409 upload_in_progress: wait (Retry-After) and ask again with the same key, never a new upload
  {
    const s = script(["in_progress", "in_progress", "ok"]);
    const waits: number[] = [];
    const out = await runIdempotentUpload({
      key: "K",
      useKey: true,
      attempt: s.attempt,
      classify,
      retryAfterMs: (e) => (e as Fail).retryAfterMs,
      sleep: async (ms) => void waits.push(ms),
    });
    assert.deepEqual(out, { id: "file-1" });
    assert.deepEqual(s.keys, ["K", "K", "K"]);
    assert.deepEqual(waits, [1500, 1500]);
  }

  // in progress for too long: gives up with the in-progress error (the caller retries later with the same key)
  {
    let t = 0;
    const s = script(["in_progress", "in_progress", "in_progress"]);
    await assert.rejects(
      runIdempotentUpload({ key: "K", useKey: true, attempt: s.attempt, classify, maxWaitMs: 2000, now: () => t, sleep: async (ms) => void (t += ms) }),
      (e: unknown) => e instanceof Fail && e.kind === "in_progress",
    );
  }

  // lost answers are retried a bounded number of times, then the error is shown
  {
    const s = script(["lost", "lost", "lost", "lost"]);
    await assert.rejects(runIdempotentUpload({ key: "K", useKey: true, attempt: s.attempt, classify, sleep: noSleep }), (e: unknown) => (e as Fail).kind === "lost");
    assert.equal(s.keys.length, 4, "1 try + 3 retries");
  }

  // older service (no header): a lost answer is NOT re-sent (it could store the file twice), as before
  {
    const s = script(["lost"]);
    await assert.rejects(runIdempotentUpload({ key: "K", useKey: false, attempt: s.attempt, classify, sleep: noSleep }));
    assert.deepEqual(s.keys, [null], "no header sent");
  }
  // ...unless the service refuses a second file anyway (chat attachment: one file per message id)
  {
    const s = script(["lost", "ok"]);
    await runIdempotentUpload({ key: "K", useKey: false, safeWithoutKey: true, attempt: s.attempt, classify, sleep: noSleep });
    assert.deepEqual(s.keys, [null, null]);
  }

  // nothing got through (status 0, e.g. a proxy 502 without CORS headers): retried with the same key first
  {
    const s = script(["unreachable", "unreachable", "ok"]);
    await runIdempotentUpload({ key: "K", useKey: true, attempt: s.attempt, classify, sleep: noSleep });
    assert.deepEqual(s.keys, ["K", "K", "K"]);
  }
  // ...but not on an older service without the key (as before)
  {
    const s = script(["unreachable"]);
    await assert.rejects(runIdempotentUpload({ key: "K", useKey: false, attempt: s.attempt, classify, sleep: noSleep }));
    assert.equal(s.keys.length, 1);
  }

  // a fatal answer (400, 403, 413, 429 flood wait) is not retried
  {
    const s = script(["fatal"]);
    await assert.rejects(runIdempotentUpload({ key: "K", useKey: true, attempt: s.attempt, classify, sleep: noSleep }));
    assert.equal(s.keys.length, 1);
  }

  // cancelled: stops at once
  {
    const ac = new AbortController();
    const s = script(["lost", "ok"]);
    ac.abort();
    await assert.rejects(runIdempotentUpload({ key: "K", useKey: true, attempt: s.attempt, classify, signal: ac.signal, sleep: noSleep }));
    assert.equal(s.keys.length, 1);
  }

  // a manual retry of the same file to the same place reuses the key; after success it is a new upload
  {
    const fp = uploadFingerprint({ name: "a.pdf", size: 38_000, lastModified: 1 }, "team:t1");
    const k1 = keyForUpload(fp);
    assert.equal(keyForUpload(fp), k1);
    assert.notEqual(keyForUpload(uploadFingerprint({ name: "a.pdf", size: 38_000, lastModified: 1 }, "team:t2")), k1);
    forgetUploadKey(fp);
    assert.notEqual(keyForUpload(fp), k1);
  }

  // Retry-After
  assert.equal(parseRetryAfter("3"), 3000);
  assert.equal(parseRetryAfter(new Date(10_000).toUTCString(), 4_000), 6000);
  assert.equal(parseRetryAfter(null), undefined);
  assert.equal(parseRetryAfter("soon"), undefined);

  // support probe: a request with the header that the browser refuses (older service's CORS) = unsupported
  {
    resetIdempotencySupport();
    const calls: boolean[] = [];
    const oldService = async (_: string, init?: RequestInit) => {
      const withKey = !!(init?.headers as Record<string, string> | undefined)?.["Idempotency-Key"];
      calls.push(withKey);
      if (withKey) throw new TypeError("Failed to fetch");
      return new Response(null, { status: 401 });
    };
    assert.equal(await idempotencySupported("https://old", oldService), false);
    assert.equal(await idempotencySupported("https://old", oldService), false);
    assert.deepEqual(calls, [true, false], "asked once per session");

    const newService = async () => new Response(null, { status: 401 });
    assert.equal(await idempotencySupported("https://new", newService), true);

    // down: unknown, asked again next time
    let up = false;
    const flaky = async () => {
      if (!up) throw new TypeError("Failed to fetch");
      return new Response("{}");
    };
    assert.equal(await idempotencySupported("https://flaky", flaky), false);
    up = true;
    assert.equal(await idempotencySupported("https://flaky", flaky), true);
  }

  console.log("idempotent-upload: all cases passed");
}

void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
