// Run: bun test "src/app/v2/(version-2)/(home)/files/_lib/files-access.test.ts"
// Files opening from what this device stored: the stored identity (nothing secret in it), the scope it gives the list
// cache, and what each live answer (same user, another user, 401, 403, offline, access re-check) does to it.
import assert from "node:assert/strict";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryStore, setCacheStoreForTests } from "@/lib/cache/cache-store";
import { clearQueryCache, getCached, resetQueryCacheForTests, setCached } from "@/lib/cache/query-cache";
import {
	beginFilesVisit,
	FilesForbiddenError,
	filesCacheScope,
	filesScopeVerified,
	getSession,
	onFilesScopeChange,
	resetSessionStateForTests,
	restoreFilesIdentity,
	storedStorage,
	type FilesCacheScope,
	type Session,
} from "./session";
import {
	identityFromSession,
	IDENTITY_NAMESPACE,
	readStoredIdentity,
	sessionFromIdentity,
	storeIdentity,
	type StoredIdentity,
} from "./stored-identity";
import { decideFilesAccess, type FilesAccessInput } from "./access-decision";
import { filesCacheKey } from "./files-cache-keys";
import { attachWriter, registerPersistTarget } from "./files-list-cache";
import { ServiceUnavailableError } from "./service-unavailable";
import { cacheKey } from "@/lib/cache/cache-key";

// ---------------------------------------------------------------- fake files backend

const answers: { status: number; body: unknown }[] = [];
globalThis.fetch = (async () => {
	const next = answers.shift() ?? { status: 500, body: null };
	return new Response(JSON.stringify(next.body), { status: next.status, headers: { "Content-Type": "application/json" } });
}) as unknown as typeof fetch;

const sessionOf = (email: string, orgId: string): Session =>
	({
		user: { id: `u-${email}`, email, name: "Ann", accessToken: "tok_user", image: null },
		session: { id: "sess_secret", userId: `u-${email}`, expiresAt: "2030-01-01T00:00:00Z", token: "tok_session" },
		organization: { id: orgId, name: "Org", role: "admin", canManageStorage: true },
	}) as unknown as Session;

const ok = (email: string, orgId: string) => ({ status: 200, body: sessionOf(email, orgId) });

const A: FilesCacheScope = { email: "a@example.com", orgId: "o1" };
const listKey = (scope: FilesCacheScope) => filesCacheKey(scope, "files:list", ["s3", "acc1", "root"]);
const identityKey = (email: string) => cacheKey(email, IDENTITY_NAMESPACE);
const tick = () => new Promise(r => setTimeout(r, 0));

function fresh() {
	resetQueryCacheForTests();
	setCacheStoreForTests(createMemoryStore());
	resetSessionStateForTests();
	answers.length = 0;
}

async function storeA(storage: StoredIdentity["storage"] = { providerId: "s3", accountId: "acc1" }) {
	const identity = identityFromSession(sessionOf(A.email, A.orgId), storage)!;
	await storeIdentity(identity);
	return identity;
}

/** A page start for the account last signed in here. */
const restoreFor = (email: string) => restoreFilesIdentity(() => readStoredIdentity(email));

const input = (over: Partial<FilesAccessInput>): FilesAccessInput => ({
	mounted: true,
	restored: true,
	stored: false,
	checking: false,
	session: null,
	isPending: false,
	error: null,
	...over,
});

// ---------------------------------------------------------------- nothing secret is stored

{
	fresh();
	const identity = identityFromSession(sessionOf("A@Example.com", "o1"), { providerId: "s3", accountId: "acc1" })!;
	assert.deepEqual(Object.keys(identity).sort(), [
		"canManageStorage",
		"email",
		"name",
		"orgId",
		"orgName",
		"role",
		"storage",
		"userId",
	]);
	const json = JSON.stringify(identity);
	for (const secret of ["sess_secret", "expiresAt", "tok_", "token", "accessToken"]) {
		assert.ok(!json.includes(secret), `the stored identity must not hold ${secret}`);
	}
	assert.equal(identity.email, "a@example.com", "lower-cased, like every cache scope");
	// What the screens get from it has no session id or expiry either.
	const shown = sessionFromIdentity(identity);
	assert.equal(shown.session.id, "");
	assert.equal(shown.session.expiresAt, undefined);
	// No organization: nothing to keep.
	assert.equal(identityFromSession({ ...sessionOf("a@example.com", "o1"), organization: null }), null);

	await storeIdentity(identity);
	const stored = JSON.stringify(await getCached(identityKey("a@example.com")));
	assert.ok(!stored.includes("sess_secret") && !stored.includes("tok_"), "nothing secret reaches the store");
	// Another address never reads it.
	assert.equal(await readStoredIdentity("b@example.com"), null);
	assert.equal(await readStoredIdentity(null), null, "signed out (no last account): nothing is read");
}

// ---------------------------------------------------------------- stored identity first, then the same live answer

{
	fresh();
	await storeA();
	const events: [FilesCacheScope | null, FilesCacheScope | null, boolean][] = [];
	const off = onFilesScopeChange((prev, next, verified) => events.push([prev, next, verified]));

	await restoreFor("a@example.com");
	assert.deepEqual(filesCacheScope(), A, "the stored lists are read at once");
	assert.equal(filesScopeVerified(), false, "but nothing is written before the live answer");
	assert.deepEqual(storedStorage(), { providerId: "s3", accountId: "acc1" }, "the storage last opened, for /v2/files");
	assert.equal(decideFilesAccess(input({ stored: true, isPending: true })).kind, "open", "the pages show at once");

	answers.push(ok("a@example.com", "o1"));
	await getSession();
	assert.deepEqual(filesCacheScope(), A);
	assert.equal(filesScopeVerified(), true);
	assert.deepEqual(events.at(-1), [A, A, true]);
	off();
}

// ---------------------------------------------------------------- answers before the live session wait for it

{
	fresh();
	await storeA();
	const client = new QueryClient();
	attachWriter(client);
	registerPersistTarget(["files", "root"], { ns: "files:list", parts: ["s3", "acc1", "root"] });

	await restoreFor("a@example.com");
	client.setQueryData(["files", "root"], [{ id: "f1", name: "a.txt", downloadUrl: "https://x/presigned?X-Amz-Signature=1" }]);
	await tick();
	assert.equal(await getCached(listKey(A)), undefined, "not written while the scope is only the stored one");

	answers.push(ok("a@example.com", "o1"));
	await getSession();
	await tick();
	const written = (await getCached(listKey(A))) as { id: string; downloadUrl?: string }[];
	assert.deepEqual(written, [{ id: "f1", name: "a.txt" }], "written once confirmed, without its download link");
}

// ---------------------------------------------------------------- another user signed in: the stored scope goes

{
	fresh();
	await storeA();
	const client = new QueryClient();
	attachWriter(client);
	registerPersistTarget(["files", "root"], { ns: "files:list", parts: ["s3", "acc1", "root"] });
	const events: [FilesCacheScope | null, FilesCacheScope | null][] = [];
	const off = onFilesScopeChange((prev, next) => events.push([prev, next]));

	await restoreFor("a@example.com");
	// B's answer arrives while A's identity is shown: it must never be stored under A.
	client.setQueryData(["files", "root"], [{ id: "b-file", name: "b.txt" }]);
	answers.push(ok("b@example.com", "o9"));
	await getSession();
	await tick();

	const B = { email: "b@example.com", orgId: "o9" };
	assert.deepEqual(filesCacheScope(), B);
	assert.deepEqual(events.at(-1), [A, B], "the layout is told, so it drops A's lists from memory and remounts");
	assert.equal(await getCached(listKey(A)), undefined, "B's rows were not stored under A");
	assert.equal(await getCached(listKey(B)), undefined, "nor under B (they were asked for under A's scope)");
	assert.equal(await getCached(identityKey("a@example.com")), undefined, "A's stored identity is dropped");
	assert.equal(((await getCached(identityKey("b@example.com"))) as StoredIdentity).orgId, "o9", "B's is kept");
	assert.equal(storedStorage(), null, "A's storage is not opened for B");
	off();
}

// ---------------------------------------------------------------- 401: blocked, sent to sign in

{
	fresh();
	await storeA();
	await setCached(listKey(A), [{ id: "f1" }]);
	await restoreFor("a@example.com");
	answers.push({ status: 401, body: null });
	assert.equal(await getSession(), null);
	assert.equal(filesCacheScope(), null, "no stored rows can be read any more");
	assert.equal(decideFilesAccess(input({ stored: false, session: null })).kind, "signed_out");
	// Even if the layout still thought something was stored, a 401 never shows it.
	assert.equal(decideFilesAccess(input({ stored: true, session: null })).kind, "signed_out");
	assert.equal(await getCached(identityKey("a@example.com")), undefined, "the next start waits for the backend");
	assert.deepEqual(await getCached(listKey(A)), [{ id: "f1" }], "the account's lists stay (like Mail on sign-out)");
}

// ---------------------------------------------------------------- 403: access screen, the scope's data dropped

{
	fresh();
	await storeA();
	await setCached(listKey(A), [{ id: "f1" }]);
	await setCached(filesCacheKey(A, "files:accounts", []), [{ accountId: "acc1" }]);
	await restoreFor("a@example.com");
	answers.push({ status: 403, body: { message: "No access", code: "files_scope_missing" } });
	let error: unknown;
	await getSession().catch(e => (error = e));
	assert.ok(error instanceof FilesForbiddenError && error.reason === "no_access");
	assert.equal(filesCacheScope(), null);
	await tick();
	assert.equal(await getCached(listKey(A)), undefined, "the stored lists are dropped");
	assert.equal(await getCached(filesCacheKey(A, "files:accounts", [])), undefined);
	assert.equal(await getCached(identityKey("a@example.com")), undefined, "and the identity");
	const decision = decideFilesAccess(input({ stored: true, error: error as Error, session: sessionOf(A.email, A.orgId) }));
	assert.equal(decision.kind, "forbidden", "the access screen wins over stored rows and an earlier answer");
}

// ---------------------------------------------------------------- 403 before the stored identity was read

{
	fresh();
	await storeA();
	await setCached(listKey(A), [{ id: "f1" }]);
	answers.push({ status: 403, body: { code: "organization_required" } });
	await getSession().catch(() => undefined);
	await restoreFor("a@example.com");
	await tick();
	assert.equal(filesCacheScope(), null, "the refused identity is not used");
	assert.equal(await getCached(listKey(A)), undefined, "and its lists are dropped too");
	assert.equal(await getCached(identityKey("a@example.com")), undefined);
}

// ---------------------------------------------------------------- no organization any more: same as a refusal

{
	fresh();
	await storeA();
	await setCached(listKey(A), [{ id: "f1" }]);
	await restoreFor("a@example.com");
	answers.push({ status: 200, body: { ...sessionOf(A.email, "o1"), organization: null } });
	const session = await getSession();
	assert.equal(filesCacheScope(), null);
	await tick();
	assert.equal(await getCached(listKey(A)), undefined);
	assert.deepEqual(decideFilesAccess(input({ session })), { kind: "no_org", reported: true });
}

// ---------------------------------------------------------------- offline return visit; first visit

{
	const offline = new ServiceUnavailableError();
	assert.equal(decideFilesAccess(input({ stored: true, error: offline })).kind, "open", "stored lists stay offline");
	assert.equal(decideFilesAccess(input({ stored: false, error: offline })).kind, "unavailable");
	assert.equal(decideFilesAccess(input({ stored: false, isPending: true })).kind, "wait", "first visit: spinner");
	assert.equal(decideFilesAccess(input({ restored: false, isPending: true })).kind, "wait", "lookup still running");
	assert.equal(decideFilesAccess(input({ mounted: false, stored: true })).kind, "wait", "server render");
	assert.equal(decideFilesAccess(input({ stored: true, error: new Error("500") })).kind, "failed");

	// The backend down at start leaves the stored identity in place.
	fresh();
	await storeA();
	await restoreFor("a@example.com");
	const realFetch = globalThis.fetch;
	globalThis.fetch = (async () => {
		throw new TypeError("Failed to fetch");
	}) as unknown as typeof fetch;
	await assert.rejects(getSession(), (e: unknown) => e instanceof ServiceUnavailableError);
	globalThis.fetch = realFetch;
	assert.deepEqual(filesCacheScope(), A);
}

// ---------------------------------------------------------------- role / app access changed: blocked until checked

{
	const session = sessionOf(A.email, A.orgId);
	assert.equal(decideFilesAccess(input({ checking: true, session })).kind, "checking", "stored rows hidden");
	assert.equal(decideFilesAccess(input({ checking: true, stored: true, isPending: true })).kind, "checking");
	assert.equal(decideFilesAccess(input({ checking: false, session })).kind, "open", "re-verified: shown again");
	const refused = new FilesForbiddenError("No access", { reason: "no_access" });
	assert.equal(decideFilesAccess(input({ checking: true, session, error: refused })).kind, "forbidden");
}

// ---------------------------------------------------------------- signed out in this tab, Files opened again

{
	fresh();
	await storeA();
	await restoreFor("a@example.com");
	answers.push(ok("a@example.com", "o1"));
	await getSession();
	assert.deepEqual(filesCacheScope(), A);
	// No AirSend account signed in any more (sign-out clears the last account; no page load in between).
	beginFilesVisit();
	assert.equal(filesCacheScope(), null, "the previous account's lists are not read");
	assert.equal(storedStorage(), null, "nor its storage opened");
	assert.equal(filesScopeVerified(), false);
}

// ---------------------------------------------------------------- "clear data on this device" takes the Files stores

{
	fresh();
	await storeA();
	await setCached(listKey(A), [{ id: "f1" }]);
	// The wipe (lib/mail/local-mail-data.ts wipeLocalMailData, used for @@ACCOUNT_REVOKED / @@BANNED and "Sign out and
	// clear data") empties the shared API cache, where the Files lists and identity live.
	await clearQueryCache();
	assert.equal(await readStoredIdentity("a@example.com"), null);
	assert.equal(await getCached(listKey(A)), undefined);
}

console.log("files-access.test.ts: ok");
