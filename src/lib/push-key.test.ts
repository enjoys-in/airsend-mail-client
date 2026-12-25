// Run: node_modules/.bin/jiti src/lib/push-key.test.ts
import assert from "node:assert/strict";
import { subscriptionKeyChanged, urlBase64ToUint8Array } from "./push-key";

// a VAPID public key is a base64url P-256 point (65 bytes)
const keyA = Buffer.alloc(65, 1).toString("base64url");
const keyB = Buffer.alloc(65, 2).toString("base64url");
const a = urlBase64ToUint8Array(keyA);
assert.equal(a.length, 65);
assert.deepEqual([...a], [...Buffer.alloc(65, 1)]);

const subA = a.slice().buffer;
assert.equal(subscriptionKeyChanged(subA, urlBase64ToUint8Array(keyA)), false, "same key: keep the subscription");
assert.equal(subscriptionKeyChanged(subA, urlBase64ToUint8Array(keyB)), true, "rotated key: subscribe again");
assert.equal(subscriptionKeyChanged(null, urlBase64ToUint8Array(keyA)), true, "no key on the subscription: subscribe again");
assert.equal(subscriptionKeyChanged(new Uint8Array(64).buffer, urlBase64ToUint8Array(keyA)), true);
console.log("push-key tests passed");
