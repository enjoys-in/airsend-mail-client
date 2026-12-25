import assert from "node:assert/strict";
import { isUserDatabase, USER_CACHES } from "./wipe-pending";
import { BLOB_CACHE_NAME, BLOB_INDEX_DB } from "../lib/blob-cache/names";

// the "clear this device" wipe covers every user database…
for (const name of ["airsend", "airsend-mailbody", "airsend-api-cache", "airsend-workspace:me@x.com", "airsend-workspace:tasks-cache", "airsend-files-lists:me@x.com", BLOB_INDEX_DB]) {
  assert.ok(isUserDatabase(name), name);
}
// …and nothing else on the origin
for (const name of ["airsend-other", "airsendx", "workbox-precache", "firebase-messaging"]) {
  assert.ok(!isUserDatabase(name), name);
}
// the cached file bytes (Cache Storage) go too
assert.ok((USER_CACHES as readonly string[]).includes(BLOB_CACHE_NAME));
console.log("wipe-pending: all cases passed");
