import assert from "node:assert/strict";
import { vacationBound, vacationDay } from "./vacation-dates";

const day = new Date(2026, 11, 24, 15, 30); // a time of day that must not leak into the bounds

// Start: local midnight; end: local 23:59:59.999; both exact instants with this zone's offset
const start = vacationBound(day, false);
const end = vacationBound(day, true);
assert.match(start, /^2026-12-24T00:00:00\.000[+-]\d{2}:\d{2}$/);
assert.match(end, /^2026-12-24T23:59:59\.999[+-]\d{2}:\d{2}$/);
assert.equal(Date.parse(start), new Date(2026, 11, 24).getTime());
assert.equal(Date.parse(end), new Date(2026, 11, 24, 23, 59, 59, 999).getTime());

// Reading back: an instant is shown on its local day; a bare date is that calendar day; empty/garbage is none
assert.equal(vacationDay(start)?.getDate(), 24);
assert.equal(vacationDay(end)?.getDate(), 24);
const bare = vacationDay("2026-01-05");
assert.deepEqual([bare?.getFullYear(), bare?.getMonth(), bare?.getDate()], [2026, 0, 5]);
assert.equal(vacationDay(""), undefined);
assert.equal(vacationDay("  "), undefined);
assert.equal(vacationDay(null), undefined);
assert.equal(vacationDay("not a date"), undefined);

console.log("vacation: all cases passed");
