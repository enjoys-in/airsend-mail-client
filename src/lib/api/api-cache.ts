import Cookies from "js-cookie"
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios"
import { apiCacheDb, isBrowser, type ApiCacheEntry } from "@/db/api-cache"

/**
 * Stale-while-revalidate for h-panel (admin) API reads, stored in IndexedDB.
 *
 * Every admin GET made through `instance` (so every API.* call) is answered from IndexedDB when a
 * copy exists, and the API is asked again in the background (deduplicated, at most every
 * REVALIDATE_AFTER_MS per URL); the fresh answer is stored, and components reading through
 * useCachedApi / <CachedApi> re-render with it. With no copy, the request goes to the API and the
 * answer is stored.
 *
 * Any admin write (POST/PUT/PATCH/DELETE, or a GET with side effects) drops the admin cache, so the
 * next read goes to the API. Logging out, or another admin session, never reads these entries.
 *
 * Never cached: secrets and key material, raw mail payloads, and GETs that change state.
 */

declare module "axios" {
  interface AxiosRequestConfig {
    /**
     * "swr" (default for admin GETs): cached copy now, refresh in the background.
     * "reload": always ask the API (the answer is still stored).
     * "no-store": bypass the cache entirely.
     */
    cachePolicy?: "swr" | "reload" | "no-store"
  }
}

const ADMIN_PREFIX = "/api/v1/admin/"
/** Older copies are not shown at all (the API is asked and waited for). */
const MAX_AGE_MS = 24 * 60 * 60 * 1000
/** A copy checked this recently is served without asking the API again. */
const REVALIDATE_AFTER_MS = 15 * 1000

/** GETs that change state: never cached, and they invalidate like a write. */
const SIDE_EFFECT_GETS = [/\/verify-records\//, /\/verify-domain-ownership\//, /\/claim-domain-ownership\//]
/** Reads that must not be persisted in the browser. */
const NEVER_STORE = [
  /\/api-keys?(\/|\?|$)/, // API key material
  /\/webhooks\/[^/]+\/secret(\?|$)/, // webhook signing secrets
  /\/webhooks\/[^/]+\/deliveries\/[^/?]+/, // one delivery: full payload, raw mail included
  ...SIDE_EFFECT_GETS,
]

/** cyrb53: small, fast, stable string hash (not for security). */
function hash(input: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/** The admin session the cache belongs to (hash of its token; never the token itself). */
export function cacheScope(): string {
  if (!isBrowser) return "server"
  const token =
    Cookies.get("admin_access_token") ||
    localStorage.getItem("admin_access_token") ||
    Cookies.get("access_token") ||
    localStorage.getItem("access_token") ||
    ""
  return token ? hash(token) : "anonymous"
}

function pathOf(url: string): string {
  const i = url.indexOf(ADMIN_PREFIX)
  return i >= 0 ? url.slice(i) : url
}

function withParams(url: string, params?: Record<string, unknown>): string {
  if (!params) return url
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null).sort(([a], [b]) => a.localeCompare(b))
  if (!entries.length) return url
  const qs = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()
  return `${url}${url.includes("?") ? "&" : "?"}${qs}`
}

/** Cache key of an admin GET URL (as passed to instance.get) for the current session. */
export function cacheKeyFor(url: string, params?: Record<string, unknown>): string {
  return `${cacheScope()}|${withParams(pathOf(url), params)}`
}

function isAdmin(url?: string): boolean {
  return !!url && url.includes(ADMIN_PREFIX)
}

function isCacheableRead(config: InternalAxiosRequestConfig): boolean {
  if (!isBrowser || !apiCacheDb) return false
  if ((config.method ?? "get").toLowerCase() !== "get") return false
  if (config.cachePolicy === "no-store") return false
  const url = config.url ?? ""
  return isAdmin(url) && !NEVER_STORE.some((re) => re.test(url))
}

function changesState(config: InternalAxiosRequestConfig): boolean {
  const url = config.url ?? ""
  if (!isAdmin(url)) return false
  const method = (config.method ?? "get").toLowerCase()
  return method !== "get" && method !== "head" && method !== "options" ? true : SIDE_EFFECT_GETS.some((re) => re.test(url))
}

// ── storage ───────────────────────────────────────────

let generation = 0
let purged = false

async function purgeOnce(): Promise<void> {
  if (purged || !apiCacheDb) return
  purged = true
  const scope = cacheScope()
  const cutoff = Date.now() - MAX_AGE_MS
  await apiCacheDb.entries.filter((e) => e.scope !== scope || e.checkedAt < cutoff).delete().catch(() => undefined)
}

async function readEntry(key: string): Promise<ApiCacheEntry | undefined> {
  return apiCacheDb?.entries.get(key).catch(() => undefined)
}

async function storeEntry(key: string, url: string, data: unknown): Promise<void> {
  if (!apiCacheDb) return
  const now = Date.now()
  const contentHash = hash(JSON.stringify(data))
  const existing = await readEntry(key)
  if (existing && existing.hash === contentHash) {
    await apiCacheDb.entries.update(key, { checkedAt: now }).catch(() => undefined)
    return
  }
  await apiCacheDb.entries
    .put({ key, scope: key.split("|")[0], url, data, hash: contentHash, updatedAt: now, checkedAt: now })
    .catch(() => undefined)
}

/**
 * After a write: mark every cached admin read of this session stale (checkedAt = 0). A stale copy
 * is never served by the adapter (the API is asked), but mounted components keep showing it until
 * the fresh answer arrives, and an unchanged answer keeps its `updatedAt` (no remount, no flicker).
 */
export async function invalidateApiCache(): Promise<void> {
  generation++
  if (!apiCacheDb) return
  const scope = cacheScope()
  await apiCacheDb.entries.where("scope").equals(scope).modify({ checkedAt: 0 }).catch(() => undefined)
}

/** Drop everything (logout / login). */
export async function clearApiCache(): Promise<void> {
  generation++
  await apiCacheDb?.entries.clear().catch(() => undefined)
}

// ── axios integration ─────────────────────────────────

const inflight = new Map<string, Promise<AxiosResponse>>()

function fetchAndStore(key: string, config: InternalAxiosRequestConfig, network: AxiosAdapter): Promise<AxiosResponse> {
  const running = inflight.get(key)
  if (running) return running
  const startedAt = generation
  const request = network(config)
    .then(async (response) => {
      const body = response.data as { success?: boolean } | undefined
      const ok = response.status >= 200 && response.status < 300 && body && typeof body === "object" && body.success !== false
      // A write since this read started may have changed the answer: do not store it.
      if (ok && startedAt === generation) await storeEntry(key, pathOf(config.url ?? ""), body)
      return response
    })
    .finally(() => inflight.delete(key))
  inflight.set(key, request)
  return request
}

/** Wraps axios' network adapter with the IndexedDB cache (installed in api.instance.ts). */
export function createCachedAdapter(network: AxiosAdapter): AxiosAdapter {
  return async (config) => {
    if (!isCacheableRead(config)) return network(config)
    await purgeOnce()
    const key = cacheKeyFor(config.url ?? "", config.params)
    if (config.cachePolicy === "reload") return fetchAndStore(key, config, network)

    const entry = await readEntry(key)
    const age = entry ? Date.now() - entry.checkedAt : Infinity
    if (!entry || age > MAX_AGE_MS) return fetchAndStore(key, config, network)
    if (age > REVALIDATE_AFTER_MS) void fetchAndStore(key, config, network).catch(() => undefined)
    return {
      data: entry.data,
      status: 200,
      statusText: "OK",
      headers: { "x-airsend-cache": "hit" },
      config,
      request: null,
    } as AxiosResponse
  }
}

/** Response interceptor: after a successful admin write, the cached reads may be wrong. */
export async function invalidateAfterWrite(response: AxiosResponse): Promise<AxiosResponse> {
  if (response.config && changesState(response.config)) await invalidateApiCache()
  return response
}
