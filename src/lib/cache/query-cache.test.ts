import assert from "node:assert/strict";
import { createMemoryStore, setCacheStoreForTests } from "./cache-store";
import { cacheKey, keyPrefix } from "./cache-key";
import {
  cachedFetch, configureNamespace, evictNow, getCached, handleCacheMessage, invalidate, load, notModified, peek,
  removeCached, resetQueryCacheForTests, revalidate, setCached, subscribe, updateCached, withEtag,
} from "./query-cache";
import { CacheSafetyError } from "./cache-safety";

const tick = () => new Promise((r) => setTimeout(r, 0));
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};

async function fresh() {
  resetQueryCacheForTests();
  const store = createMemoryStore();
  setCacheStoreForTests(store);
  return store;
}

async function main() {
  // revalidate-then-update: stored copy first, then the API's answer reaches memory, subscribers and the store
  {
    const store = await fresh();
    const key = cacheKey("me@x.com", "mail:shared-mailboxes");
    await setCached(key, ["old"]);
    resetQueryCacheForTests(); // a new page: memory empty, IndexedDB keeps the copy
    setCacheStoreForTests(store);
    const seen: unknown[] = [];
    const s0 = await load<string[]>(key);
    assert.deepEqual(s0.data, ["old"]);
    assert.equal(s0.confirmed, false);
    const unsubscribe = subscribe(key, () => seen.push(peek(key).data));
    const value = await revalidate(key, async () => ["new"]);
    assert.deepEqual(value, ["new"]);
    assert.deepEqual(peek(key).data, ["new"]);
    assert.equal(peek(key).confirmed, true);
    assert.equal(peek(key).fetching, false);
    assert.deepEqual(seen.at(-1), ["new"]);
    assert.deepEqual(store.entries.get(key)?.data, ["new"]);
    assert.equal(store.entries.get(key)?.ns, "mail:shared-mailboxes");
    assert.equal(store.entries.get(key)?.scope, "me@x.com");
    unsubscribe();
  }

  // cachedFetch: the stored copy at once, onData again with the API's answer
  {
    await fresh();
    const key = cacheKey("me@x.com", "phone:colleagues");
    await setCached(key, [1]);
    const calls: [unknown, string][] = [];
    const api = deferred<number[]>();
    const first = await cachedFetch(key, () => api.promise, { onData: (d, src) => calls.push([d, src]) });
    assert.deepEqual(first, [1]);
    assert.deepEqual(calls, [[[1], "cache"]]);
    api.resolve([1, 2]);
    await tick(); await tick();
    assert.deepEqual(calls, [[[1], "cache"], [[1, 2], "network"]]);
    // no stored copy: waits for the API
    const other = cacheKey("me@x.com", "phone:colleagues", { page: 2 });
    assert.deepEqual(await cachedFetch(other, async () => [9]), [9]);
    // unchanged answer: no second onData
    const again: string[] = [];
    await cachedFetch(other, async () => [9], { onData: (_d, src) => again.push(src) });
    await tick(); await tick();
    assert.deepEqual(again, ["cache"]);
  }

  // in-flight requests for the same key are shared
  {
    await fresh();
    const key = cacheKey("me@x.com", "settings:user");
    let n = 0;
    const api = deferred<string>();
    const fetcher = () => { n++; return api.promise; };
    const a = revalidate(key, fetcher);
    const b = revalidate(key, fetcher);
    api.resolve("v");
    assert.equal(await a, "v");
    assert.equal(await b, "v");
    assert.equal(n, 1);
  }

  // ETag: sent back as If-None-Match; a 304 keeps the copy and only records the check
  {
    const store = await fresh();
    const key = cacheKey("me@x.com", "mail:quota");
    await revalidate(key, async () => withEtag({ used: 1 }, '"e1"'));
    assert.equal(store.entries.get(key)?.etag, '"e1"');
    const updatedAt = peek(key).updatedAt;
    let sent: string | undefined;
    await new Promise((r) => setTimeout(r, 2));
    await revalidate(key, async ({ etag }) => { sent = etag; return notModified(); });
    assert.equal(sent, '"e1"');
    assert.deepEqual(peek(key).data, { used: 1 });
    assert.equal(peek(key).updatedAt, updatedAt);
    assert.ok(peek(key).checkedAt > updatedAt);
  }

  // a write while a request runs wins over the request's (older) answer
  {
    await fresh();
    const key = cacheKey("me@x.com", "ws:teams");
    const api = deferred<string>();
    const pending = revalidate(key, () => api.promise);
    await setCached(key, "optimistic");
    api.resolve("stale-server-answer");
    await pending;
    assert.equal(peek(key).data, "optimistic");
    await updateCached<string>(key, (cur) => `${cur}+1`);
    assert.equal(await getCached(key), "optimistic+1");
    await updateCached<string>(key, () => undefined); // no change
    assert.equal(await getCached(key), "optimistic+1");
  }

  // errors keep the value shown
  {
    await fresh();
    const key = cacheKey("me@x.com", "ns");
    await setCached(key, "kept");
    await assert.rejects(revalidate(key, async () => { throw new Error("offline"); }));
    assert.equal(peek(key).data, "kept");
    assert.equal((peek(key).error as Error).message, "offline");
  }

  // invalidate: only the prefix (one account, one namespace) is marked stale
  {
    const store = await fresh();
    const mine = cacheKey("a@x.com", "ws:channels", { team: 1 });
    const theirs = cacheKey("b@x.com", "ws:channels", { team: 1 });
    const otherNs = cacheKey("a@x.com", "ws:teams");
    await setCached(mine, 1); await setCached(theirs, 2); await setCached(otherNs, 3);
    await invalidate(keyPrefix("a@x.com", "ws:channels"));
    assert.equal(peek(mine).checkedAt, 0);
    assert.equal(store.entries.get(mine)?.checkedAt, 0);
    assert.ok(peek(theirs).checkedAt > 0);
    assert.ok(peek(otherNs).checkedAt > 0);
    await removeCached(keyPrefix("a@x.com"));
    assert.equal(store.entries.has(mine), false);
    assert.equal(store.entries.has(otherNs), false);
    assert.equal(store.entries.has(theirs), true);
    assert.equal(peek(mine).has, false);
  }

  // another tab wrote: this tab picks the new value up from the store
  {
    const store = await fresh();
    const key = cacheKey("me@x.com", "ns");
    await setCached(key, "mine");
    const entry = store.entries.get(key)!;
    store.entries.set(key, { ...entry, data: "theirs", hash: "h2" });
    await handleCacheMessage({ t: "set", key, hash: "h2" });
    assert.equal(peek(key).data, "theirs");
    await handleCacheMessage({ t: "clear" });
    assert.equal(peek(key).has, false);
  }

  // secrets are refused (development throws) and never stored
  {
    const store = await fresh();
    const key = cacheKey("me@x.com", "ns");
    await assert.rejects(revalidate(key, async () => ({ user: "me", token: "jwt" })), CacheSafetyError);
    assert.equal(store.entries.size, 0);
    assert.equal(peek(key).has, false);
  }

  // memory-only namespaces never reach the store; namespace version bumps drop old entries
  {
    const store = await fresh();
    configureNamespace("live", { persist: false });
    const live = cacheKey("me@x.com", "live");
    await setCached(live, 1);
    assert.equal(peek(live).data, 1);
    assert.equal(store.entries.size, 0);

    const key = cacheKey("me@x.com", "shape");
    await setCached(key, { v: 1 });
    resetQueryCacheForTests(); setCacheStoreForTests(store);
    configureNamespace("shape", { version: 2 });
    assert.equal((await load(key)).has, false);
    await tick();
    assert.equal(store.entries.has(key), false);
  }

  // eviction through the store: per-namespace caps, least recently used first
  {
    const store = await fresh();
    configureNamespace("big", { maxEntries: 2 });
    const k = (i: number) => cacheKey("me@x.com", "big", { i });
    for (const i of [1, 2, 3]) {
      await setCached(k(i), i);
      store.meta.set(k(i), { ...store.meta.get(k(i))!, accessedAt: i });
    }
    const dropped = await evictNow();
    assert.deepEqual(dropped, [k(1)]);
    assert.equal(store.entries.has(k(1)), false);
    assert.equal(store.entries.has(k(3)), true);
  }

  // unscoped keys are refused
  {
    await fresh();
    await assert.rejects(setCached("teams", 1));
  }
  console.log("query-cache: all cases passed");
}

main().catch((e) => { console.error(e); process.exit(1); });
