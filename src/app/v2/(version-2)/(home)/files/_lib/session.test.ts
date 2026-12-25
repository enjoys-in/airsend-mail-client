// Run: bun "src/app/v2/(version-2)/(home)/files/_lib/session.test.ts"
import assert from "node:assert/strict";
import { FilesForbiddenError, getSession, loadSession } from "./session";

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
	// Two checks at once share one request.
	answers.push(ok);
	const [a, b] = await Promise.all([loadSession(), loadSession()]);
	assert.equal(calls, 1);
	assert.equal(a?.user.email, "a@example.com");
	assert.equal(b, a);

	// Later navigations reuse the page load's answer.
	await loadSession();
	await loadSession();
	assert.equal(calls, 1);

	// A refetch (window focus) asks again; a refusal drops the answer, so the next check (Retry) fetches again.
	answers.push({ status: 403, body: { message: "No access", code: "files_scope_missing" } });
	await assert.rejects(getSession(), (e: unknown) => e instanceof FilesForbiddenError && e.reason === "no_access");
	assert.equal(calls, 2);
	answers.push(ok);
	await loadSession();
	assert.equal(calls, 3);

	// Signed out (401): nothing is kept.
	answers.push({ status: 401, body: null });
	assert.equal(await getSession(), null);
	answers.push(ok);
	await loadSession();
	assert.equal(calls, 5);

	console.log("session.test.ts: ok");
})().catch(error => {
	console.error(error);
	process.exit(1);
});
