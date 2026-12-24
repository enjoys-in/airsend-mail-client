import assert from "node:assert/strict";
import { createRpcClient, createRpcServer, RpcError, type RpcHandlers, type RpcRequest } from "./protocol";
import type { MailBodyEntry } from "./types";

const entry: MailBodyEntry = { mailbox: "me@x.com", message_id: "m1", chiper_text: "-----BEGIN PGP MESSAGE-----", key_version: "1", rev: "3", size: 27, cached_at: 1, last_access: 1 };

async function main() {
  // round trip through a fake worker: requests carry ids, answers resolve the right call
  const stored = new Map<string, MailBodyEntry>();
  const handlers: RpcHandlers = {
    init: () => ({ vfs: "test" }),
    get: ({ mailbox, messageId }) => stored.get(`${mailbox}|${messageId}`) ?? null,
    put: ({ entry }) => void stored.set(`${entry.mailbox}|${entry.message_id}`, entry),
    deleteIds: ({ mailbox, messageIds }) => messageIds.forEach((id) => stored.delete(`${mailbox}|${id}`)),
    deleteMailbox: () => { throw new Error("disk I/O error"); },
    prune: ({ keep }) => keep,
    wipe: () => stored.clear(),
  };
  const serve = createRpcServer(handlers);
  const client = createRpcClient((request) => { void serve(request).then((response) => client.receive(response)); }, 200);

  assert.deepEqual(await client.call("init", undefined), { vfs: "test" });
  await client.call("put", { entry });
  // answered out of order: each call still gets its own answer
  const [a, b] = await Promise.all([client.call("get", { mailbox: "me@x.com", messageId: "m1" }), client.call("get", { mailbox: "me@x.com", messageId: "nope" })]);
  assert.deepEqual(a, entry);
  assert.equal(b, null);

  // a handler error comes back as a rejection, not a crash
  await assert.rejects(client.call("deleteMailbox", { mailbox: "me@x.com" }), (e: Error) => e instanceof RpcError && /disk I\/O/.test(e.message));
  // unknown op and malformed messages
  assert.deepEqual(await serve({ id: 9, op: "drop-table", args: null }), { id: 9, ok: false, error: 'unknown op "drop-table"' });
  assert.equal(await serve("garbage"), null);
  client.receive({ nonsense: true }); // ignored

  // no answer: the call times out
  const silent = createRpcClient(() => undefined, 20);
  await assert.rejects(silent.call("init", undefined), /timed out/);

  // the worker dies: pending and later calls reject at once
  const sent: RpcRequest[] = [];
  const dying = createRpcClient((r) => void sent.push(r), 5000);
  const pending = dying.call("get", { mailbox: "a", messageId: "b" });
  dying.fail("mail body worker failed: boom");
  await assert.rejects(pending, /boom/);
  await assert.rejects(dying.call("wipe", undefined), /boom/);
  assert.equal(dying.failed, true);
  console.log("mail-body protocol: all cases passed");
}
main().catch((e) => { console.error(e); process.exit(1); });
