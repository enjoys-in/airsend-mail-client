import type { AxiosInstance, AxiosRequestConfig } from "axios"
import { getEmail } from "@/lib/api/auth-state"
import { CacheSafetyError, isNeverCacheUrl } from "./cache-safety"
import { notModified, withEtag, type Fetcher } from "./query-cache"

/** The API answered 2xx with { success: false }. */
export class ApiResultError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ApiResultError"
  }
}

/** The signed-in account's cache scope (lower-cased email), or null before the profile loads. */
export function accountScope(): string | null {
  const email = getEmail()
  return email ? email.trim().toLowerCase() : null
}

function guardUrl(url: string) {
  if (isNeverCacheUrl(url)) throw new CacheSafetyError(`Refusing to cache ${url}: this endpoint returns secrets or one-time data`)
}

type Envelope = { success?: boolean; result?: unknown; message?: string }

export interface AxiosFetcherOptions<T> {
  config?: AxiosRequestConfig
  /** What to cache from the response body. Default: `body.result` of the { success, result } envelope. */
  select?: (body: any) => T // eslint-disable-line @typescript-eslint/no-explicit-any
}

/**
 * Fetcher for an axios GET: sends If-None-Match when the stored copy has an ETag (a 304 keeps
 * the copy), stores the response's ETag, rejects { success: false } bodies with ApiResultError.
 *
 *   useCachedQuery(key, axiosFetcher(instance, "/api/v1/shared-mailboxes"))
 */
export function axiosFetcher<T>(client: AxiosInstance, url: string, options: AxiosFetcherOptions<T> = {}): Fetcher<T> {
  guardUrl(url)
  return async ({ etag }) => {
    const response = await client.get(url, {
      ...options.config,
      // the h-panel adapter must not keep a second copy of what this cache stores
      cachePolicy: "no-store",
      headers: { ...(options.config?.headers as Record<string, string> | undefined), ...(etag ? { "If-None-Match": etag } : {}) },
      validateStatus: (s) => (s >= 200 && s < 300) || s === 304,
    })
    if (response.status === 304) return notModified()
    const body = response.data as Envelope
    if (!options.select && body && typeof body === "object" && body.success === false) throw new ApiResultError(body.message || "Request failed")
    const data = options.select ? options.select(body) : ((body?.result ?? null) as T)
    return withEtag(data, response.headers?.etag as string | undefined)
  }
}

/** Fetcher for a `fetch` GET returning JSON (same ETag handling). `select` picks what to cache. */
export function jsonFetcher<T>(url: string, init: RequestInit = {}, select: (body: any) => T = (b) => b as T): Fetcher<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
  guardUrl(url)
  return async ({ etag }) => {
    const headers = new Headers(init.headers)
    if (etag) headers.set("If-None-Match", etag)
    const res = await fetch(url, { ...init, headers })
    if (res.status === 304) return notModified()
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
    return withEtag(select(await res.json()), res.headers.get("etag"))
  }
}
