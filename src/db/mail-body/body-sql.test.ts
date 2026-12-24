import assert from "node:assert/strict";
import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import { bodyHandlers, migrate, type SqlDb } from "./body-sql";
import type { MailBodyEntry } from "./types";

const body = (mailbox: string, id: string, size = 10, at = 1): MailBodyEntry => ({
  mailbox, message_id: id, chiper_text: "x".repeat(size), key_version: "k1", rev: 1, size, cached_at: at, last_access: at,
});

async function main() {
  const sqlite3 = await sqlite3InitModule();
  const db = new sqlite3.oo1.DB(":memory:") as unknown as SqlDb;
  migrate(db);
  migrate(db); // idempotent
  const clock = 100;
  const h = bodyHandlers(db, () => clock);

  // put / get: same row back, rev as text, last access recorded
  h.put({ entry: body("me@x.com", "m1", 5, 1) });
  const got = h.get({ mailbox: "me@x.com", messageId: "m1" })!;
  assert.equal(got.chiper_text, "xxxxx");
  assert.equal(got.rev, "1");
  assert.equal(got.key_version, "k1");
  assert.equal(h.get({ mailbox: "me@x.com", messageId: "m1" })!.last_access, 100);
  assert.equal(h.get({ mailbox: "other@x.com", messageId: "m1" }), null);

  // upsert replaces
  h.put({ entry: { ...body("me@x.com", "m1", 3, 2), key_version: "k2" } });
  assert.equal(h.get({ mailbox: "me@x.com", messageId: "m1" })!.key_version, "k2");

  // delete by ids, per mailbox
  h.put({ entry: body("me@x.com", "m2") });
  h.put({ entry: body("shared@x.com", "m2") });
  h.deleteIds({ mailbox: "me@x.com", messageIds: ["m2"] });
  assert.equal(h.get({ mailbox: "me@x.com", messageId: "m2" }), null);
  assert.ok(h.get({ mailbox: "shared@x.com", messageId: "m2" }));

  // prune: mailboxes not kept go
  assert.deepEqual(h.prune({ keep: ["ME@x.com"] }), ["shared@x.com"]);
  assert.equal(h.get({ mailbox: "shared@x.com", messageId: "m2" }), null);
  assert.deepEqual(h.prune({ keep: [] }), []); // never everything by mistake

  // eviction: per-mailbox cap, least recently used first
  h.clear();
  for (let i = 1; i <= 5; i++) h.put({ entry: body("a@x.com", `a${i}`, 10, i) });
  h.evict(["a@x.com"], { perMailbox: 3, totalBytes: 1e9 });
  const left = (db.selectValues("SELECT message_id FROM bodies ORDER BY message_id") as string[]);
  assert.deepEqual(left, ["a3", "a4", "a5"]);

  // eviction: total size, across mailboxes
  for (let i = 1; i <= 3; i++) h.put({ entry: body("b@x.com", `b${i}`, 10, 10 + i) });
  h.evict([], { perMailbox: 100, totalBytes: 35 });
  const kept = db.selectValues("SELECT message_id FROM bodies ORDER BY last_access DESC") as string[];
  assert.deepEqual(kept, ["b3", "b2", "b1"]);

  h.deleteMailbox({ mailbox: "b@x.com" });
  assert.equal(Number(db.selectValue("SELECT COUNT(*) FROM bodies")), 0);
  console.log("mail-body sql: all cases passed");
}
main().catch((e) => { console.error(e); process.exit(1); });
