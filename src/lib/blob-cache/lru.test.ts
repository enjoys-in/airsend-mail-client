import assert from "node:assert/strict";
import { BLOB_CACHE_MAX_ENTRY_BYTES, isCacheableSize, pickEvictions } from "./lru";

const e = (key: string, size: number, lastUsed: number) => ({ key, size, lastUsed });

// under the limit: nothing goes
assert.deepEqual(pickEvictions([e("a", 10, 1), e("b", 10, 2)], 20), []);

// over: least recently used first, only as many as needed
assert.deepEqual(pickEvictions([e("new", 10, 9), e("old", 10, 1), e("mid", 10, 5)], 20), ["old"]);
assert.deepEqual(pickEvictions([e("new", 10, 9), e("old", 10, 1), e("mid", 10, 5)], 10), ["old", "mid"]);

// the entry just written survives while older ones can make room, even if its lastUsed is older
assert.deepEqual(pickEvictions([e("fresh", 10, 0), e("x", 10, 3), e("y", 10, 4)], 20, "fresh"), ["x"]);
// ...and goes only when nothing else is left
assert.deepEqual(pickEvictions([e("fresh", 30, 0), e("x", 10, 3)], 20, "fresh"), ["x", "fresh"]);

// size cap
assert.equal(isCacheableSize(38_000), true);
assert.equal(isCacheableSize(0), false);
assert.equal(isCacheableSize(BLOB_CACHE_MAX_ENTRY_BYTES), true);
assert.equal(isCacheableSize(BLOB_CACHE_MAX_ENTRY_BYTES + 1), false);

console.log("blob-cache lru: all cases passed");
