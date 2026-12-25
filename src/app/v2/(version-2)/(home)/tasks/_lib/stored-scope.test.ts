// Run: bun "src/app/v2/(version-2)/(home)/tasks/_lib/stored-scope.test.ts"
import assert from "node:assert/strict";
import { findUnsafeField } from "@/lib/cache/cache-safety";
import { createMemoryStore, setCacheStoreForTests } from "@/lib/cache/cache-store";
import { cacheKey } from "@/lib/cache/cache-key";
import { clearQueryCache, getCached, resetQueryCacheForTests } from "@/lib/cache/query-cache";
import { isUserDatabase } from "@/db/wipe-pending";
import { getAccessBlock, resetAccessBlock, setAccessBlock } from "./access-block";
import { recheckAccess, type AccessRecheckDeps } from "./access-recheck";
import { isPersistableQuery, TASKS_CACHE_DB_NAME } from "./query-persist";
import {
  decideStoredScope,
  forgetWorkspace,
  isUsableScope,
  profileAllowsTasks,
  rememberedWorkspaceId,
  sessionOutcomeFromResult,
  toStoredScope,
} from "./stored-scope";
import {
  dropStoredScope,
  latestStoredScope,
  loadStoredScope,
  peekStoredScope,
  rememberWorkspace,
  resetStoredScopeMemory,
  saveStoredScope,
  TASKS_IDENTITY_NS,
} from "./stored-scope-store";

const tick = () => new Promise((r) => setTimeout(r, 0));

// A better-auth session as get-session returns it: everything except the user's name, id, email and locale, and the
// active workspace, must stay out of the stored copy.
const session = {
  session: {
    id: "sess_123",
    token: "secret-session-token",
    expiresAt: "2027-01-01T00:00:00.000Z",
    ipAddress: "10.0.0.1",
    userAgent: "Mozilla/5.0",
    userId: "u1",
    activeOrganizationId: "w1",
  },
  user: {
    id: "u1",
    email: "Me@X.com",
    name: "Me Myself",
    locale: "en",
    role: "admin",
    emailVerified: true,
    image: "https://cdn.example.com/a.png?X-Amz-Signature=abc&X-Amz-Credential=def",
    banned: false,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
};

const workspaces = [
  { id: "w1", name: "Acme", slug: "acme", logo: null, metadata: { secretToken: "x" }, createdAt: new Date() },
  { id: "w2", name: "Side", slug: "side" },
];

function scopeFor(account: string, userId = "u1") {
  return toStoredScope({
    account,
    user: { ...session.user, id: userId },
    activeWorkspaceId: session.session.activeOrganizationId,
    workspaces,
  });
}

async function fresh() {
  resetQueryCacheForTests();
  setCacheStoreForTests(createMemoryStore());
  resetStoredScopeMemory();
  resetAccessBlock();
}

function recheckDeps(overrides: Partial<AccessRecheckDeps>) {
  const log: string[] = [];
  const deps: AccessRecheckDeps = {
    setBlock: (block) => {
      log.push(`block:${block}`);
      setAccessBlock(block);
    },
    verifySession: async () => ({ kind: "verified", userId: "u1" }),
    profileAllowsTasks: async () => true,
    refreshRole: async () => {
      log.push("refreshRole");
    },
    refreshRows: () => log.push("refreshRows"),
    dropStoredData: async () => {
      log.push("drop");
    },
    onUnauthorized: () => log.push("unauthorized"),
    ...overrides,
  };
  return { deps, log };
}

async function main() {
  // nothing secret is stored: only id, email, name, locale and workspace ids/names/slugs
  {
    const scope = scopeFor("Me@X.com");
    const json = JSON.stringify(scope);
    for (const secret of ["sess_123", "secret-session-token", "expiresAt", "10.0.0.1", "Mozilla", "token", "admin", "X-Amz", "secretToken", "role", "image"]) {
      assert.ok(!json.includes(secret), `stored scope must not contain ${secret}`);
    }
    assert.equal(findUnsafeField(scope), null);
    assert.deepEqual(Object.keys(scope.user).sort(), ["email", "id", "locale", "name"]);
    assert.deepEqual(scope.workspaces, [
      { id: "w1", name: "Acme", slug: "acme" },
      { id: "w2", name: "Side", slug: "side" },
    ]);
    assert.equal(scope.account, "me@x.com");
    assert.equal(scope.activeWorkspaceId, "w1");
  }

  // a stored copy is used only by the AirSend account it was saved for
  {
    const scope = scopeFor("me@x.com");
    assert.ok(isUsableScope(scope, "ME@x.com "));
    assert.ok(!isUsableScope(scope, "other@x.com"));
    assert.ok(!isUsableScope(scope, null));
    assert.ok(!isUsableScope({ account: "me@x.com" }, "me@x.com"));
  }

  // session outcomes → what happens to the stored pages
  {
    const stored = scopeFor("me@x.com");
    assert.equal(decideStoredScope(stored, { kind: "verified", userId: "u1" }), "keep");
    assert.equal(decideStoredScope(stored, { kind: "verified", userId: "u2" }), "replace");
    assert.equal(decideStoredScope(null, { kind: "verified", userId: "u2" }), "keep");
    assert.equal(decideStoredScope(stored, { kind: "unauthorized" }), "block");
    assert.equal(decideStoredScope(stored, { kind: "unreachable" }), "block");
    assert.equal(decideStoredScope(stored, { kind: "forbidden" }), "deny");

    assert.deepEqual(sessionOutcomeFromResult({ data: session }), { kind: "verified", userId: "u1" });
    assert.deepEqual(sessionOutcomeFromResult({ data: null }), { kind: "unauthorized" });
    assert.deepEqual(sessionOutcomeFromResult({ data: null, error: { status: 401 } }), { kind: "unauthorized" });
    assert.deepEqual(sessionOutcomeFromResult({ data: null, error: { status: 403 } }), { kind: "forbidden" });
    assert.deepEqual(sessionOutcomeFromResult({ data: null, error: { status: 503 } }), { kind: "unreachable" });
    assert.deepEqual(sessionOutcomeFromResult({ data: null, error: {} }), { kind: "unreachable" });
    assert.deepEqual(sessionOutcomeFromResult(null), { kind: "unreachable" });
  }

  // the AirSend profile's Tasks access (same rule as useFeatureAccess)
  {
    const has = (w: { scopes?: string[] } | null | undefined) => !!w?.scopes?.some((s) => s.startsWith("tasks:"));
    assert.equal(profileAllowsTasks(null, has), null);
    assert.equal(profileAllowsTasks({ authz: { apps: { tasks: { enabled: false } } }, workspace: { scopes: ["tasks:rw"] } }, has), false);
    assert.equal(profileAllowsTasks({ authz: { apps: { tasks: { enabled: true } } } }, has), true);
    assert.equal(profileAllowsTasks({ workspace: { scopes: ["files:rw"] } }, has), false);
    assert.equal(profileAllowsTasks({ workspace: { scopes: ["tasks:ro"] } }, has), true);
  }

  // remembered workspace: the session's active one, else the last opened; corrected when the list disagrees
  {
    const scope = { ...scopeFor("me@x.com"), lastWorkspaceId: "w2" };
    assert.equal(rememberedWorkspaceId(scope), "w1");
    assert.equal(rememberedWorkspaceId({ ...scope, activeWorkspaceId: null }), "w2");
    assert.equal(rememberedWorkspaceId(null), null);
    const corrected = forgetWorkspace(scope, "w1");
    assert.equal(corrected.activeWorkspaceId, null);
    assert.equal(rememberedWorkspaceId(corrected), "w2");
    assert.deepEqual(corrected.workspaces.map((w) => w.id), ["w2"]);
  }

  // store: saved per account, read back on the next page, another account never sees it
  {
    await fresh();
    saveStoredScope(scopeFor("me@x.com"));
    await tick();
    resetQueryCacheForTests(); // a new page: memory empty, the store keeps the copy
    resetStoredScopeMemory();
    const loaded = await loadStoredScope("ME@x.com");
    assert.equal(loaded?.user.id, "u1");
    assert.equal(await loadStoredScope("other@x.com"), null);
    rememberWorkspace("me@x.com", "w2");
    assert.equal(peekStoredScope("me@x.com")?.lastWorkspaceId, "w2");
    assert.equal(latestStoredScope("me@x.com", null)?.lastWorkspaceId, "w2");
  }

  // switching user / access removed: the stored identity of that account is dropped
  {
    await fresh();
    saveStoredScope(scopeFor("me@x.com"));
    saveStoredScope(scopeFor("you@x.com", "u9"));
    await tick();
    await dropStoredScope("me@x.com", "u1");
    assert.equal(peekStoredScope("me@x.com"), null);
    // a stale context copy is not used once dropped
    assert.equal(latestStoredScope("me@x.com", scopeFor("me@x.com")), null);
    assert.equal(await getCached(cacheKey("me@x.com", TASKS_IDENTITY_NS)), undefined);
    resetStoredScopeMemory();
    assert.equal(await loadStoredScope("me@x.com"), null);
    assert.equal((await loadStoredScope("you@x.com"))?.user.id, "u9");
  }

  // "clear this device" (account revoked / banned, or the user's choice) removes the identity and the Tasks data
  {
    await fresh();
    saveStoredScope(scopeFor("me@x.com"));
    await tick();
    await clearQueryCache();
    resetStoredScopeMemory();
    assert.equal(await loadStoredScope("me@x.com"), null);
    assert.ok(isUserDatabase(TASKS_CACHE_DB_NAME), "the Tasks snapshot database is deleted by the wipe");
  }

  // metadata only in the Tasks snapshot: no secret fields, no presigned URLs, no session/API-key queries
  {
    assert.ok(isPersistableQuery(["tasks", "p1"], { id: "p1", columns: [{ id: "c1", tasks: [{ id: "t1", title: "A" }] }] }));
    assert.ok(!isPersistableQuery(["api-keys"], [{ id: "k" }]));
    assert.ok(!isPersistableQuery(["sessions"], [{ id: "s" }]));
    assert.ok(!isPersistableQuery(["task", "t1"], { id: "t1", accessToken: "abc" }));
    assert.ok(
      !isPersistableQuery(["task", "t1"], {
        id: "t1",
        attachment: "https://bucket.s3.amazonaws.com/f?X-Amz-Signature=a&X-Amz-Credential=b",
      }),
    );
  }

  // @@AUTHZ_UPDATED, still allowed: blocked while checking, then open with fresh rows and role
  {
    resetAccessBlock();
    let seenWhileVerifying = "";
    const { deps, log } = recheckDeps({
      verifySession: async () => {
        seenWhileVerifying = getAccessBlock();
        return { kind: "verified", userId: "u1" };
      },
    });
    assert.equal(await recheckAccess(deps), "open");
    assert.equal(seenWhileVerifying, "checking");
    assert.deepEqual(log, ["block:checking", "refreshRole", "block:open", "refreshRows"]);
    assert.equal(getAccessBlock(), "open");
  }

  // session check answers 401 (no session): the stored pages leave at once for the sign-in flow
  {
    resetAccessBlock();
    const { deps, log } = recheckDeps({ verifySession: async () => ({ kind: "unauthorized" }) });
    assert.equal(await recheckAccess(deps), "unauthorized");
    assert.deepEqual(log, ["block:checking", "unauthorized", "block:open"]);
    assert.ok(!log.includes("refreshRows"));
  }

  // 403 from the session check: access screen, stored data dropped
  {
    resetAccessBlock();
    const { deps, log } = recheckDeps({ verifySession: async () => ({ kind: "forbidden" }) });
    assert.equal(await recheckAccess(deps), "denied");
    assert.deepEqual(log, ["block:checking", "block:denied", "drop"]);
    assert.equal(getAccessBlock(), "denied");
    // denied stays for this page (only a new visit opens Tasks again)
    setAccessBlock("open");
    assert.equal(getAccessBlock(), "denied");
  }

  // the AirSend profile no longer grants Tasks: access screen, stored data dropped, no refresh
  {
    resetAccessBlock();
    const { deps, log } = recheckDeps({ profileAllowsTasks: async () => false });
    assert.equal(await recheckAccess(deps), "denied");
    assert.deepEqual(log, ["block:checking", "block:denied", "drop"]);
  }

  // stays blocked until the role is re-read
  {
    resetAccessBlock();
    let release!: () => void;
    const roleRead = new Promise<void>((r) => (release = r));
    const { deps } = recheckDeps({ refreshRole: () => roleRead });
    const done = recheckAccess(deps);
    await tick();
    await tick();
    assert.equal(getAccessBlock(), "checking");
    release();
    assert.equal(await done, "open");
    assert.equal(getAccessBlock(), "open");
  }

  console.log("stored-scope: all cases passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
