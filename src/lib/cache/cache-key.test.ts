import assert from "node:assert/strict";
import { cacheKey, keyPrefix, parseKey, stableStringify } from "./cache-key";

// scope is normalised, so the same account always gets the same key
assert.equal(cacheKey(" Me@X.com ", "mail:shared-mailboxes"), "me@x.com::mail:shared-mailboxes::");
assert.equal(cacheKey("me@x.com", "calendar:events", { month: "2026-12", cal: "c1" }), 'me@x.com::calendar:events::{"cal":"c1","month":"2026-12"}');
assert.equal(cacheKey("me@x.com", "ns", { b: 1, a: undefined }), 'me@x.com::ns::{"b":1}');
assert.equal(cacheKey("me@x.com", "ns", "inbox"), "me@x.com::ns::inbox");
assert.equal(stableStringify({ b: [1, { d: 2, c: 1 }], a: null }), '{"a":null,"b":[1,{"c":1,"d":2}]}');

// two accounts never share a key or a prefix
const a = cacheKey("a@x.com", "ns", { id: 1 });
const b = cacheKey("b@x.com", "ns", { id: 1 });
assert.notEqual(a, b);
assert.ok(a.startsWith(keyPrefix("A@x.com", "ns")));
assert.ok(!b.startsWith(keyPrefix("a@x.com")));
// a scope that is a prefix of another must not match it
assert.ok(!cacheKey("a@x.com.evil", "ns").startsWith(keyPrefix("a@x.com")));

// unscoped or malformed keys are refused
assert.throws(() => cacheKey("", "ns"));
assert.throws(() => cacheKey("   ", "ns"));
assert.throws(() => cacheKey("me@x.com", ""));
assert.throws(() => cacheKey("a::b", "ns"));
assert.throws(() => cacheKey("me@x.com", "a::b"));

assert.deepEqual(parseKey(cacheKey("me@x.com", "ws:teams", { t: 1 })), { scope: "me@x.com", ns: "ws:teams", params: '{"t":1}' });
assert.equal(parseKey("hash|/api/v1/admin/users"), null);
console.log("cache-key: all cases passed");
