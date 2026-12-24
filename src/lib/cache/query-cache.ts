import { CACHE_SCHEMA_VERSION } from "@/db/api-cache"
import { cacheStore, hashString, type ApiCacheEntry } from "./cache-store"
import { parseKey } from "./cache-key"
import { assertCacheSafe } from "./cache-safety"
import { DEFAULT_LIMITS, planEviction, type EvictionLimits, type NamespaceLimits } from "./cache-eviction"

/**
 * Stale-while-revalidate cache for API reads, persisted in IndexedDB (`airsend-api-cache`, shared
 * with the h-panel adapter). The model is the mail list's: show the stored copy at once, ask the
 * API meanwhile, and when it answers update the store, every subscriber (this tab and others,
 * through a BroadcastChannel) and any app state fed through `onData`.
 *
 * Keys come from `cacheKey(scope, namespace, params)` (cache-key.ts) and are always scoped to an
 * account or mailbox. React components use `useCachedQuery` (hooks/use-cached-query.ts); stores
 * and other non-React code use `cachedFetch` / `getCached`. Mutations and socket events patch the
 * cache with `setCached` / `updateCached` and mark it stale with `invalidate`.
 *
 * Never cached: secrets (cache-safety.ts checks every value before it is written).
 */

// ── namespaces ────────────────────────────────────────

export interface NamespaceConfig extends NamespaceLimits {
  /** Bump when the shape of the cached value changes: older entries are dropped. Default 1. */
  version?: number
  /** A stored copy not confirmed by the API for this long is not shown (the API is awaited). Default 30 days. */
  maxAge?: number
  /** False: memory only (this tab), never IndexedDB. */
  persist?: boolean
}

const namespaces = new Map<string, NamespaceConfig>()

/** Size caps, version and lifetime of a namespace (call at module load, next to its fetchers). */
export function configureNamespace(ns: string, config: NamespaceConfig): void {
  namespaces.set(ns, { ...namespaces.get(ns), ...config })
}

const DEFAULT_MAX_AGE = 30 * 24 * 60 * 60 * 1000
/** Larger values are kept in memory only. */
export const MAX_ENTRY_BYTES = 5 * 1024 * 1024
/** Entries kept in memory that no component shows. */
const MEMORY_ENTRIES = 1000
/** A focus or reconnect re-asks the API only for copies checked longer ago than this. */
const FOCUS_THROTTLE_MS = 5000
/** Last-access writes (LRU) at most this often per key. */
const TOUCH_EVERY_MS = 60 * 1000

const schemaOf = (ns: string) => CACHE_SCHEMA_VERSION * 1000 + (namespaces.get(ns)?.version ?? 1)
const persists = (ns: string) => namespaces.get(ns)?.persist !== false

function limits(): EvictionLimits {
  const perNs: Record<string, NamespaceLimits> = {}
  for (const [ns, c] of namespaces) perNs[ns] = { maxBytes: c.maxBytes, maxEntries: c.maxEntries }
  return { ...DEFAULT_LIMITS, namespaces: perNs }
}

function nsOf(key: string): string {
  const parsed = parseKey(key)
  if (!parsed) throw new Error(`query cache: "${key}" is not a scoped key; build it with cacheKey(scope, namespace, params)`)
  return parsed.ns
}

// ── fetch results ─────────────────────────────────────

const NOT_MODIFIED: unique symbol = Symbol("not-modified")
export interface NotModified {
  readonly [NOT_MODIFIED]: true
}
/** Fetcher result for a 304: the stored copy is current. */
export function notModified(): NotModified {
  return { [NOT_MODIFIED]: true }
}

export class WithEtag<T> {
  constructor(
    readonly data: T,
    readonly etag?: string,
  ) {}
}
/** Fetcher result with the response's ETag, sent back as If-None-Match next time. */
export function withEtag<T>(data: T, etag?: string | null): WithEtag<T> {
  return new WithEtag(data, etag ?? undefined)
}

export interface FetchContext {
  key: string
  /** ETag of the stored copy: send as If-None-Match, answer `notModified()` on a 304. */
  etag?: string
}
export type FetchOutcome<T> = T | WithEtag<T> | NotModified
export type Fetcher<T> = (ctx: FetchContext) => Promise<FetchOutcome<T>>

function isNotModified(v: unknown): v is NotModified {
  return !!v && typeof v === "object" && NOT_MODIFIED in v
}

// ── in-memory state ───────────────────────────────────

export interface CacheSnapshot<T = unknown> {
  /** The cached value (check `has`: null is a valid value). */
  data: T | undefined
  has: boolean
  hash: string
  /** When the value last changed. */
  updatedAt: number
  /** When the API last confirmed it; 0 = marked stale. */
  checkedAt: number
  etag?: string
  /** The stored copy has been looked up. */
  loaded: boolean
  /** The API is being asked. */
  fetching: boolean
  /** Last error asking the API (the value, if any, stays). */
  error: unknown
  /** The API answered in this tab since the page loaded. */
  confirmed: boolean
}

export const EMPTY_SNAPSHOT: CacheSnapshot<never> = Object.freeze({
  data: undefined,
  has: false,
  hash: "",
  updatedAt: 0,
  checkedAt: 0,
  loaded: false,
  fetching: false,
  error: null,
  confirmed: false,
})

const states = new Map<string, CacheSnapshot>()
const listeners = new Map<string, Set<() => void>>()
const loads = new Map<string, Promise<CacheSnapshot>>()
const inflight = new Map<string, Promise<unknown>>()
const versions = new Map<string, number>()
const touched = new Map<string, number>()

/** The key's state right now (synchronous; memory only). */
export function peek<T>(key: string): CacheSnapshot<T> {
  return (states.get(key) as CacheSnapshot<T> | undefined) ?? EMPTY_SNAPSHOT
}

export function subscribe(key: string, listener: () => void): () => void {
  let set = listeners.get(key)
  if (!set) listeners.set(key, (set = new Set()))
  set.add(listener)
  return () => {
    set.delete(listener)
    if (!set.size) listeners.delete(key)
  }
}

function notify(key: string) {
  listeners.get(key)?.forEach((l) => l())
}

function patch(key: string, changes: Partial<CacheSnapshot>) {
  states.set(key, { ...peek(key), ...changes })
  notify(key)
}

function forget(key: string) {
  loads.delete(key)
  if (!states.delete(key)) return
  notify(key)
}

const versionOf = (key: string) => versions.get(key) ?? 0
/** A write or invalidation: answers of requests started before it are ignored. */
function bump(key: string) {
  versions.set(key, versionOf(key) + 1)
  inflight.delete(key)
}

function trimMemory() {
  if (states.size <= MEMORY_ENTRIES) return
  for (const key of states.keys()) {
    if (states.size <= MEMORY_ENTRIES) break
    if (!listeners.has(key) && !mounted.has(key) && !inflight.has(key)) {
      states.delete(key)
      loads.delete(key)
    }
  }
}

// ── storage ───────────────────────────────────────────

function isUsable(entry: ApiCacheEntry, ns: string, now: number): boolean {
  if (entry.schemaVersion !== schemaOf(ns)) return false
  const maxAge = namespaces.get(ns)?.maxAge ?? DEFAULT_MAX_AGE
  return now - Math.max(entry.updatedAt, entry.checkedAt) <= maxAge
}

function touch(key: string, now: number) {
  if (now - (touched.get(key) ?? 0) < TOUCH_EVERY_MS) return
  touched.set(key, now)
  void cacheStore().touch([key], now)
}

async function readStored(key: string): Promise<ApiCacheEntry | undefined> {
  const ns = nsOf(key)
  if (!persists(ns)) return undefined
  const entry = await cacheStore().get(key)
  if (!entry) return undefined
  const now = Date.now()
  if (!isUsable(entry, ns, now)) {
    void cacheStore().remove([key])
    return undefined
  }
  touch(key, now)
  return entry
}

/** Look up the stored copy once (deduplicated); resolves with the key's state. */
export function load<T>(key: string): Promise<CacheSnapshot<T>> {
  const current = peek<T>(key)
  if (current.loaded) return Promise.resolve(current)
  const running = loads.get(key)
  if (running) return running as Promise<CacheSnapshot<T>>
  startBackground()
  const p: Promise<CacheSnapshot> = readStored(key)
    .catch(() => undefined)
    .then((entry) => {
      if (loads.get(key) === p) loads.delete(key)
      const cur = peek(key)
      // The API (or a setCached) may have answered first: its value wins
      if (entry && !cur.has) {
        patch(key, { data: entry.data, has: true, hash: entry.hash, updatedAt: entry.updatedAt, checkedAt: entry.checkedAt, etag: entry.etag, loaded: true })
      } else if (!cur.loaded) {
        patch(key, { loaded: true })
      }
      trimMemory()
      return peek(key)
    })
  loads.set(key, p)
  return p as Promise<CacheSnapshot<T>>
}

/** The cached value (memory, else IndexedDB), without asking the API; undefined when none. */
export async function getCached<T>(key: string): Promise<T | undefined> {
  const s = await load<T>(key)
  return s.has ? s.data : undefined
}

/**
 * Store a value for `key`: memory, subscribers, then IndexedDB and other tabs. An unchanged value
 * only records the check (no re-render of the data). Returns true when the value changed.
 */
async function write(key: string, data: unknown, etag: string | undefined, checkedAt: number): Promise<boolean> {
  const ns = nsOf(key)
  const json = JSON.stringify(data) ?? "null"
  const hash = hashString(json)
  const cur = peek(key)
  if (cur.has && cur.hash === hash) {
    patch(key, { checkedAt, etag: etag ?? cur.etag, loaded: true })
    if (persists(ns)) void cacheStore().update(key, { checkedAt, ...(etag ? { etag } : {}) })
    return false
  }
  // Before anything is shown or stored: secrets throw here in development
  const persist = persists(ns) && json.length <= MAX_ENTRY_BYTES && assertCacheSafe(data, `"${ns}"`)
  const now = Date.now()
  patch(key, { data, has: true, hash, updatedAt: now, checkedAt, etag, loaded: true })
  trimMemory()
  if (!persist) return true
  const parsed = parseKey(key)!
  await cacheStore().put({ key, scope: parsed.scope, ns, url: parsed.params, data, hash, updatedAt: now, checkedAt, etag, size: json.length, schemaVersion: schemaOf(ns) })
  touched.set(key, now)
  broadcast({ t: "set", key, hash })
  scheduleEviction()
  return true
}

// ── revalidation ──────────────────────────────────────

/**
 * Ask the API for `key` now (one request per key at a time) and store the answer. Resolves with
 * the current value. A setCached / invalidate while the request runs wins over its answer.
 */
export function revalidate<T>(key: string, fetcher: Fetcher<T>): Promise<T | undefined> {
  const running = inflight.get(key)
  if (running) return running as Promise<T | undefined>
  const version = versionOf(key)
  patch(key, { fetching: true })
  const promise: Promise<T | undefined> = (async () => {
    const cur = await load<T>(key)
    const outcome = await fetcher({ key, etag: cur.has ? cur.etag : undefined })
    if (versionOf(key) !== version) return peek<T>(key).data
    if (isNotModified(outcome)) {
      const now = peek<T>(key)
      if (!now.has) throw new Error(`query cache: 304 for ${key} without a stored copy`)
      await write(key, now.data, undefined, Date.now())
      return now.data
    }
    const { data, etag } = outcome instanceof WithEtag ? (outcome as WithEtag<T>) : { data: outcome as T, etag: undefined }
    await write(key, data, etag, Date.now())
    return data
  })().then(
    (value) => {
      if (inflight.get(key) === promise) inflight.delete(key)
      patch(key, { fetching: inflight.has(key), error: null, ...(versionOf(key) === version ? { confirmed: true } : {}) })
      return value
    },
    (error: unknown) => {
      if (inflight.get(key) === promise) inflight.delete(key)
      patch(key, { fetching: inflight.has(key), error })
      throw error
    },
  )
  inflight.set(key, promise)
  return promise
}

export interface CachedFetchOptions<T> {
  /** Copies checked by the API this recently are not re-asked. Default 0 (always revalidate). */
  staleTime?: number
  /** Ignore the stored copy and wait for the API. */
  force?: boolean
  /**
   * Called with the stored copy at once (source "cache"), then again with the API's answer when it
   * differs (source "network"): feed it into a store (Zustand / Redux) to update the UI.
   */
  onData?: (data: T, source: "cache" | "network") => void
}

/**
 * Non-React read: the stored copy if there is one (the API is asked in the background and
 * `onData` gets its answer), else the API's answer.
 *
 *   await cachedFetch(cacheKey(email, "phone:colleagues"), () => voiceApi.colleagues(), {
 *     onData: (colleagues) => usePhoneStore.setState({ colleagues }),
 *   })
 */
export async function cachedFetch<T>(key: string, fetcher: Fetcher<T>, options: CachedFetchOptions<T> = {}): Promise<T> {
  const cur = await load<T>(key)
  if (cur.has && !options.force) {
    options.onData?.(cur.data as T, "cache")
    if (Date.now() - cur.checkedAt >= (options.staleTime ?? 0)) {
      const before = cur.hash
      revalidate(key, fetcher).then(
        (value) => {
          if (peek(key).hash !== before) options.onData?.(value as T, "network")
        },
        () => undefined,
      )
    }
    return cur.data as T
  }
  const value = (await revalidate(key, fetcher)) as T
  options.onData?.(value, "network")
  return value
}

// ── mutations ─────────────────────────────────────────

/** Replace the cached value (optimistic update, or a socket event's payload). */
export async function setCached<T>(key: string, value: T, options: { etag?: string } = {}): Promise<void> {
  bump(key)
  await write(key, value, options.etag, Date.now())
}

/** Patch the cached value: `fn` gets the current one (undefined when none) and returns the next; undefined = no change. */
export async function updateCached<T>(key: string, fn: (current: T | undefined) => T | undefined): Promise<void> {
  const cur = await load<T>(key)
  const next = fn(cur.has ? (cur.data as T) : undefined)
  if (next === undefined) return
  await setCached(key, next)
}

function markStaleInMemory(prefix: string) {
  for (const [key, s] of states) {
    if (!key.startsWith(prefix)) continue
    bump(key)
    if (s.has) patch(key, { checkedAt: 0 })
  }
}

function revalidateMounted(prefix: string) {
  for (const [key, regs] of mounted) {
    if (!key.startsWith(prefix)) continue
    const reg = regs.values().next().value
    if (reg) revalidate(key, reg.fetcher).catch(() => undefined)
  }
}

/**
 * Mark every entry whose key starts with `prefix` stale (`keyPrefix(scope, ns)` or a full key):
 * shown copies stay on screen and mounted ones are re-asked now, others on their next read.
 */
export async function invalidate(prefix: string): Promise<void> {
  if (!prefix) throw new Error("query cache: invalidate needs a key prefix")
  markStaleInMemory(prefix)
  revalidateMounted(prefix)
  const keys = await cacheStore().keysWithPrefix(prefix)
  await Promise.all(keys.map((k) => cacheStore().update(k, { checkedAt: 0 })))
  broadcast({ t: "invalidate", prefix })
}

/** Drop entries whose key starts with `prefix` (memory, IndexedDB, other tabs). */
export async function removeCached(prefix: string): Promise<void> {
  if (!prefix) throw new Error("query cache: removeCached needs a key prefix")
  dropFromMemory(prefix)
  await cacheStore().remove(await cacheStore().keysWithPrefix(prefix))
  broadcast({ t: "remove", prefix })
}

function dropFromMemory(prefix: string) {
  for (const key of [...states.keys()]) {
    if (!key.startsWith(prefix)) continue
    bump(key)
    forget(key)
  }
}

/** Forget everything (the full "clear data on this device" wipe). */
export async function clearQueryCache(): Promise<void> {
  dropFromMemory("")
  touched.clear()
  await cacheStore().clear()
  broadcast({ t: "clear" })
}

// ── mounted queries, focus and reconnect ──────────────

export interface Registration {
  fetcher: Fetcher<unknown>
  revalidateOnFocus: boolean
  revalidateOnReconnect: boolean
}

const mounted = new Map<string, Set<Registration>>()

/** A component shows `key`: focus, reconnect and invalidate re-ask the API through its fetcher. */
export function register(key: string, reg: Registration): () => void {
  startBackground()
  let set = mounted.get(key)
  if (!set) mounted.set(key, (set = new Set()))
  set.add(reg)
  return () => {
    set.delete(reg)
    if (!set.size) mounted.delete(key)
  }
}

function revalidateAll(kind: "focus" | "reconnect") {
  const now = Date.now()
  for (const [key, regs] of mounted) {
    const reg = [...regs].find((r) => (kind === "focus" ? r.revalidateOnFocus : r.revalidateOnReconnect))
    if (!reg) continue
    if (kind === "focus" && now - peek(key).checkedAt < FOCUS_THROTTLE_MS) continue
    revalidate(key, reg.fetcher).catch(() => undefined)
  }
}

// ── other tabs ────────────────────────────────────────

type Message = { t: "set"; key: string; hash: string } | { t: "invalidate"; prefix: string } | { t: "remove"; prefix: string } | { t: "clear" }

const CHANNEL = "airsend-api-cache"
let channel: BroadcastChannel | null = null
let started = false

function broadcast(message: Message) {
  try {
    channel?.postMessage(message)
  } catch {
    // closed channel: other tabs refresh on their next read
  }
}

/** Exported for tests: what a message from another tab does here. */
export async function handleCacheMessage(message: Message): Promise<void> {
  switch (message.t) {
    case "set": {
      if (!states.has(message.key) || peek(message.key).hash === message.hash) return
      const entry = await cacheStore().get(message.key).catch(() => undefined)
      if (!entry || entry.hash !== message.hash) return
      bump(message.key)
      patch(message.key, { data: entry.data, has: true, hash: entry.hash, updatedAt: entry.updatedAt, checkedAt: entry.checkedAt, etag: entry.etag, loaded: true })
      return
    }
    case "invalidate":
      markStaleInMemory(message.prefix)
      // A hidden tab re-asks when it is shown again (focus), not now
      if (typeof document === "undefined" || document.visibilityState === "visible") revalidateMounted(message.prefix)
      return
    case "remove":
      dropFromMemory(message.prefix)
      return
    case "clear":
      dropFromMemory("")
      touched.clear()
      return
  }
}

/** Browser only, once: other tabs' writes, focus / reconnect revalidation, first eviction pass. */
function startBackground() {
  if (started || typeof window === "undefined") return
  started = true
  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL)
    channel.onmessage = (event: MessageEvent<Message>) => void handleCacheMessage(event.data)
  }
  window.addEventListener("focus", () => revalidateAll("focus"))
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") revalidateAll("focus")
  })
  window.addEventListener("online", () => revalidateAll("reconnect"))
  scheduleEviction(10_000)
}

// ── eviction ──────────────────────────────────────────

let evictionTimer: ReturnType<typeof setTimeout> | null = null

/** Run eviction soon (debounced): after writes, and once after the page starts. */
export function scheduleEviction(delay = 3000): void {
  if (typeof window === "undefined" || evictionTimer) return
  evictionTimer = setTimeout(() => {
    evictionTimer = null
    void evictNow()
  }, delay)
}

/**
 * Drop entries of another schema version, then the least recently used ones over the caps
 * (50 MB in all, 10 MB / 2000 entries per namespace unless configured). Shown keys go last.
 */
export async function evictNow(): Promise<string[]> {
  const metas = await cacheStore().allMeta()
  const outdated = new Set(
    metas
      .filter((m) => Math.floor(m.schemaVersion / 1000) !== CACHE_SCHEMA_VERSION || (namespaces.has(m.ns) && m.schemaVersion !== schemaOf(m.ns)))
      .map((m) => m.key),
  )
  const keep = new Set<string>([...mounted.keys(), ...listeners.keys()])
  const lru = planEviction(
    metas.filter((m) => !outdated.has(m.key)),
    limits(),
    keep,
  )
  const drop = [...outdated, ...lru]
  if (drop.length) {
    await cacheStore().remove(drop)
    for (const key of drop) if (!keep.has(key)) forget(key)
  }
  return drop
}

/** Tests: forget all in-memory state and configuration. */
export function resetQueryCacheForTests(): void {
  states.clear()
  listeners.clear()
  loads.clear()
  inflight.clear()
  versions.clear()
  touched.clear()
  mounted.clear()
  namespaces.clear()
}
