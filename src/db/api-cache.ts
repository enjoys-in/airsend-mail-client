import Dexie, { type EntityTable } from "dexie"

/**
 * IndexedDB copy of API responses (stale-while-revalidate). Two writers share it, through
 * lib/cache/cache-store.ts:
 * - the h-panel axios adapter (lib/api/api-cache.ts): namespace "h-panel", key `${sessionHash}|${url}`;
 * - useCachedQuery / cachedFetch (lib/cache/query-cache.ts): key `${account}::${namespace}::${params}`.
 * A database of its own so the mail database's schema/versions are never touched.
 */
export interface ApiCacheEntry {
  key: string
  /** Who the data belongs to: a hash of the admin session (h-panel) or the account email. Nobody else reads it. */
  scope: string
  /** Cache namespace ("h-panel", "mail:shared-mailboxes", ...): per-namespace size caps and versions. */
  ns: string
  /** h-panel: the request URL. Query cache: the params part of the key. */
  url: string
  /** The cached value (h-panel: the response body { success, result, message }). */
  data: unknown
  /** Hash of `data`, to tell a real change from a re-check returning the same thing. */
  hash: string
  /** When `data` last changed. */
  updatedAt: number
  /** When the API was last asked (changed or not); 0 = marked stale. */
  checkedAt: number
  /** ETag of the response, sent back as If-None-Match. */
  etag?: string
  /** Approximate size in bytes (JSON length). */
  size: number
  /** CACHE_SCHEMA_VERSION * 1000 + namespace version: entries of other versions are dropped. */
  schemaVersion: number
}

/** What eviction needs, without loading the values. */
export interface ApiCacheMeta {
  key: string
  ns: string
  scope: string
  size: number
  /** Last read or write: least recently used entries go first. */
  accessedAt: number
  schemaVersion: number
}

export const API_CACHE_DB_NAME = "airsend-api-cache"

/** Bump to drop every stored entry (all namespaces). */
export const CACHE_SCHEMA_VERSION = 1

export function approxSize(value: unknown): number {
  try {
    return JSON.stringify(value)?.length ?? 0
  } catch {
    return 0
  }
}

class ApiCacheDatabase extends Dexie {
  entries!: EntityTable<ApiCacheEntry, "key">
  meta!: EntityTable<ApiCacheMeta, "key">

  constructor() {
    super(API_CACHE_DB_NAME)
    this.version(1).stores({ entries: "key, scope, checkedAt" })
    this.version(2)
      .stores({ entries: "key, scope, checkedAt, ns", meta: "key, ns, accessedAt" })
      .upgrade(async (tx) => {
        // Version 1 held h-panel responses only
        const metas: ApiCacheMeta[] = []
        await tx
          .table("entries")
          .toCollection()
          .modify((e: ApiCacheEntry) => {
            e.ns = e.ns ?? "h-panel"
            e.size = e.size ?? approxSize(e.data)
            e.schemaVersion = e.schemaVersion ?? CACHE_SCHEMA_VERSION * 1000 + 1
            metas.push({ key: e.key, ns: e.ns, scope: e.scope, size: e.size, accessedAt: e.checkedAt, schemaVersion: e.schemaVersion })
          })
        await tx.table("meta").bulkPut(metas)
      })
  }
}

export const isBrowser = typeof window !== "undefined" && typeof indexedDB !== "undefined"

/** Null on the server (SSR) and where IndexedDB is unavailable; every caller handles that. */
export const apiCacheDb: ApiCacheDatabase | null = isBrowser ? new ApiCacheDatabase() : null
