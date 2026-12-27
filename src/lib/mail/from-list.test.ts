// Run: bun src/lib/mail/from-list.test.ts
import assert from "node:assert/strict";
import { buildFromOptions } from "./from-list";

const me = { email: "me6@airsend.in", name: "Me" };
const list = (input: Parameters<typeof buildFromOptions>[0]) => buildFromOptions(input).map((o) => `${o.email} ${o.kind}`);

// the account itself is offered although the list of accounts is empty
assert.deepEqual(list({ current: me, accounts: [], aliases: ["me7@airsend.in"] }), ["me6@airsend.in account", "me7@airsend.in alias"]);
assert.deepEqual(list({ current: me, accounts: undefined, aliases: undefined }), ["me6@airsend.in account"]);

// once each, the current account first
assert.deepEqual(
  list({ current: me, accounts: [{ email: "other@x.com" }, { email: "ME6@airsend.in" }], aliases: ["me6@airsend.in", "*@*.airsend.in"], shared: [{ email: "team@x.com", name: "Team" }] }),
  ["me6@airsend.in account", "other@x.com account", "team@x.com shared"],
);
assert.equal(buildFromOptions({ current: me, aliases: ["me7@airsend.in"] })[1].name, "Me", "an alias shows the account's name");

// accounts given by the caller, and nobody signed in
assert.deepEqual(list({ current: null, accounts: [{ email: "a@x.com", name: "A" }] }), ["a@x.com account"]);
assert.deepEqual(list({ current: { email: "" } }), []);
console.log("from-list: ok");
