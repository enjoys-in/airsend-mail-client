// Run: bun "src/app/v2/(version-2)/(home)/files/_lib/session.test.ts"
import assert from "node:assert/strict";
import { FilesForbiddenError, filesCacheScope, getSession } from "./session";

const answers: { status: number; body: unknown }[] = [];
let calls = 0;
globalThis.fetch = (async () => {
	calls++;
	const next = answers.shift() ?? { status: 500, body: null };
	return new Response(JSON.stringify(next.body), { status: next.status, headers: { "Content-Type": "application/json" } });
}) as typeof fetch;

const ok = {
	status: 200,
	body: {
		user: { id: "u1", email: "a@example.com", name: "A" },
		session: { id: "s1", userId: "u1" },
		organization: { id: "o1", name: "Org", role: "member", canManageStorage: false },
	},
};

(async () => {
	// Callers asking at once share one request.
	answers.push(ok);
	const [a, b] = await Promise.all([getSession(), getSession()]);
	assert.equal(calls, 1);
	assert.equal(a?.user.email, "a@example.com");
	assert.equal(b, a);
	assert.deepEqual(filesCacheScope(), { email: "a@example.com", orgId: "o1" });

	// A refusal throws and drops the cache scope; the next ask is a new request.
	answers.push({ status: 403, body: { message: "No access", code: "files_scope_missing" } });
	await assert.rejects(getSession(), (e: unknown) => e instanceof FilesForbiddenError && e.reason === "no_access");
	assert.equal(calls, 2);
	assert.equal(filesCacheScope(), null);

	// Signed out (401): null.
	answers.push({ status: 401, body: null });
	assert.equal(await getSession(), null);
	assert.equal(calls, 3);

	console.log("session.test.ts: ok");
})().catch(error => {
	console.error(error);
	process.exit(1);
});
