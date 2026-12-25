import assert from "node:assert/strict";
import { isUserDatabase, LEGACY_FILE_COPIES_CACHE, LEGACY_FILE_COPIES_DATABASE, USER_CACHES } from "./wipe-pending";

// the "clear this device" wipe covers every user database…
for (const name of ["airsend", "airsend-mailbody", "airsend-api-cache", "airsend-workspace:me@x.com", "airsend-workspace:tasks-cache", "airsend-files-lists:me@x.com", LEGACY_FILE_COPIES_DATABASE]) {
  assert.ok(isUserDatabase(name), name);
}
// …and nothing else on the origin
for (const name of ["airsend-other", "airsendx", "workbox-precache", "firebase-messaging"]) {
  assert.ok(!isUserDatabase(name), name);
}
// the copies of opened files an earlier version kept (Cache Storage and its index) still go
assert.equal(LEGACY_FILE_COPIES_CACHE, "airsend-files-blobs");
assert.equal(LEGACY_FILE_COPIES_DATABASE, "airsend-files-blob-index");
assert.ok((USER_CACHES as readonly string[]).includes(LEGACY_FILE_COPIES_CACHE));
console.log("wipe-pending: all cases passed");
