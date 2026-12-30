import assert from "node:assert/strict";
import {
  isTrustedImageSender,
  readTrustedImageSenders,
  withTrustedImageSender,
  withoutTrustedImageSender,
} from "./trusted-images";

assert.deepEqual(readTrustedImageSenders(undefined), []);
assert.deepEqual(readTrustedImageSenders(["A@X.com", "a@x.com", "nope", 3, " b@y.org "]), ["a@x.com", "b@y.org"]);

assert.equal(isTrustedImageSender(["a@x.com"], "A@x.com"), true);
assert.equal(isTrustedImageSender(["a@x.com"], "b@x.com"), false);
assert.equal(isTrustedImageSender(["a@x.com"], undefined), false);

assert.deepEqual(withTrustedImageSender(["a@x.com"], "B@y.org"), ["a@x.com", "b@y.org"]);
assert.deepEqual(withTrustedImageSender(["a@x.com", "b@y.org"], "a@x.com"), ["b@y.org", "a@x.com"], "moves to the end");
assert.deepEqual(withTrustedImageSender(["a@x.com"], "not an address"), ["a@x.com"]);
assert.deepEqual(withoutTrustedImageSender(["a@x.com", "b@y.org"], "A@X.com"), ["b@y.org"]);

console.log("trusted-images.test: ok");
