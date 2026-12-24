import assert from "node:assert/strict";
import { selectBodyBackend } from "./select-backend";
import type { BodyBackend } from "./types";

const fake = (kind: BodyBackend["kind"]): BodyBackend => ({
  kind,
  get: async () => undefined, put: async () => {}, deleteIds: async () => {}, deleteMailbox: async () => {}, prune: async () => [], wipe: async () => {},
});

async function main() {
  // SQLite starts: it is used, and the old IndexedDB copy is dropped
  let migrated = 0;
  const a = await selectBodyBackend({ sqlite: async () => fake("sqlite"), indexeddb: () => fake("indexeddb"), onSqlite: () => void migrated++ });
  assert.equal(a.kind, "sqlite");
  assert.equal(migrated, 1);

  // SQLite cannot start (no OPFS, worker error, timeout): IndexedDB, and the copy there is kept
  const reasons: unknown[] = [];
  const b = await selectBodyBackend({
    sqlite: async () => { throw new Error("SQLite on OPFS is not available here"); },
    indexeddb: () => fake("indexeddb"),
    onSqlite: () => void migrated++,
    onFallback: (r) => void reasons.push(r),
  });
  assert.equal(b.kind, "indexeddb");
  assert.equal(migrated, 1);
  assert.match(String((reasons[0] as Error).message), /not available/);

  // a failing migration does not lose the SQLite store
  const c = await selectBodyBackend({ sqlite: async () => fake("sqlite"), indexeddb: () => fake("indexeddb"), onSqlite: () => { throw new Error("blocked"); } });
  assert.equal(c.kind, "sqlite");
  console.log("mail-body select-backend: all cases passed");
}
main().catch((e) => { console.error(e); process.exit(1); });
