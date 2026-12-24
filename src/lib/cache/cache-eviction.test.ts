import assert from "node:assert/strict";
import { planEviction } from "./cache-eviction";
import type { ApiCacheMeta } from "@/db/api-cache";

const m = (key: string, ns: string, size: number, accessedAt: number): ApiCacheMeta => ({ key, ns, scope: "s", size, accessedAt, schemaVersion: 1001 });

// within every cap: nothing goes
assert.deepEqual(planEviction([m("a", "x", 10, 1), m("b", "y", 10, 2)], { totalBytes: 100, defaults: { maxBytes: 50 } }), []);

// namespace byte cap: least recently used of that namespace first, other namespaces untouched
assert.deepEqual(
  planEviction([m("x1", "x", 40, 3), m("x2", "x", 40, 1), m("x3", "x", 40, 2), m("y1", "y", 40, 0)], { totalBytes: 1000, defaults: { maxBytes: 100 } }),
  ["x2"],
);

// namespace entry cap with a per-namespace override
assert.deepEqual(
  planEviction([m("x1", "x", 1, 3), m("x2", "x", 1, 1), m("x3", "x", 1, 2), m("y1", "y", 1, 0), m("y2", "y", 1, 5)], {
    totalBytes: 1000,
    defaults: { maxEntries: 10 },
    namespaces: { x: { maxEntries: 1 } },
  }),
  ["x2", "x3"],
);

// total cap across namespaces: globally oldest first
assert.deepEqual(
  planEviction([m("a", "x", 30, 5), m("b", "y", 30, 1), m("c", "z", 30, 3), m("d", "x", 30, 4)], { totalBytes: 70, defaults: {} }),
  ["b", "c"],
);

// keys shown right now go last, even when they are the oldest
assert.deepEqual(planEviction([m("old", "x", 60, 1), m("new", "x", 60, 2)], { totalBytes: 100, defaults: {} }, new Set(["old"])), ["new"]);
console.log("cache-eviction: all cases passed");
