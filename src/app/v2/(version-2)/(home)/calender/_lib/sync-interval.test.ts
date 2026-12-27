// Run: npx tsx "src/app/v2/(version-2)/(home)/calender/_lib/sync-interval.test.ts"
import assert from "node:assert/strict";
import { calendarSyncMinutes } from "./sync-interval";

for (const kept of [1, 5, 15, "1", "5", "15"]) assert.equal(calendarSyncMinutes(kept), Number(kept));
// Never chosen (the API's own default is 60), or no longer offered
for (const other of [undefined, null, "", 0, 60, "60", 30, 1440, "abc", -1]) assert.equal(calendarSyncMinutes(other), 5);

console.log("sync-interval: ok");
