import assert from "node:assert/strict";
import { isUserDatabase } from "./wipe-pending";

// the "clear this device" wipe covers every user database…
for (const name of ["airsend", "airsend-mailbody", "airsend-api-cache", "airsend-workspace:me@x.com", "airsend-workspace:tasks-cache", "airsend-files-lists:me@x.com"]) {
  assert.ok(isUserDatabase(name), name);
}
// …and nothing else on the origin
for (const name of ["airsend-other", "airsendx", "workbox-precache", "firebase-messaging"]) {
  assert.ok(!isUserDatabase(name), name);
}
console.log("wipe-pending: all cases passed");
