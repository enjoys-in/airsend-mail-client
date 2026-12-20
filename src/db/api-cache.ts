import Dexie, { type EntityTable } from "dexie"

/**
 * IndexedDB copy of h-panel API responses (stale-while-revalidate, see lib/api/api-cache.ts).
 * A database of its own so the mail database's schema/versions are never touched.
 */
export interface ApiCacheEntry {
  /** `${scope}|${url}` */
  key: string
  /** Hash of the admin session the response belongs to; other sessions never read it. */
  scope: string
  url: string
  /** The response body as returned by the API ({ success, result, message }). */
  data: unknown
  /** Hash of `data`, to tell a real change from a re-check returning the same thing. */
  hash: string
  /** When `data` last changed. */
  updatedAt: number
  /** When the API was last asked (changed or not). */
  checkedAt: number
}

class ApiCacheDatabase extends Dexie {
  entries!: EntityTable<ApiCacheEntry, "key">

  constructor() {
    super("airsend-api-cache")
    this.version(1).stores({ entries: "key, scope, checkedAt" })
  }
}

export const isBrowser = typeof window !== "undefined" && typeof indexedDB !== "undefined"

/** Null on the server (SSR) and where IndexedDB is unavailable; every caller handles that. */
export const apiCacheDb: ApiCacheDatabase | null = isBrowser ? new ApiCacheDatabase() : null
