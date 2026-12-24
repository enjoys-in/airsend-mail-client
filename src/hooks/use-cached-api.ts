"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLiveQuery } from "dexie-react-hooks"
import { apiCacheDb } from "@/db/api-cache"
import { instance } from "@/lib/api/api.instance"
import { cacheKeyFor, onAdminCacheUpdate } from "@/lib/api/api-cache"

export interface CachedApiOptions {
  /**
   * "swr" (default): show the IndexedDB copy at once, refresh in the background.
   * "network-first": wait for the API (edit forms); the stored copy is only used if the API fails.
   */
  policy?: "swr" | "network-first"
}

export interface CachedApiState<T extends unknown[]> {
  /** `result` of each response, in the order of the URLs; undefined until known. */
  results: { [K in keyof T]: T[K] | undefined }
  /** True while some URL has neither data nor an error. */
  isLoading: boolean
  /** True while the API is being asked (also when cached data is shown). */
  isRefreshing: boolean
  /** First error of a URL that has no data to show. */
  error: unknown
  /** Changes only when some response's content changed: use as a React key to remount on new data. */
  version: string
  /** Ask the API now (result stored and shown). */
  refresh: () => Promise<void>
}

/** Thrown when the API answers 2xx with { success: false }. */
export class ApiResultError extends Error {}

type Body = { success?: boolean; result?: unknown; message?: string }

/**
 * Read admin APIs through the IndexedDB cache (lib/api/api-cache.ts): data shows at once from the
 * stored copy, the API is asked in the background, and the component re-renders when the stored
 * copy changes — here or after a write anywhere in the panel invalidated it.
 */
export function useCachedApis<T extends unknown[]>(urls: (string | null | undefined)[], options: CachedApiOptions = {}): CachedApiState<T> {
  const policy = options.policy ?? "swr"
  const signature = urls.map((u) => u ?? "").join("\n")
  const keys = useMemo(() => urls.map((u) => (u ? cacheKeyFor(u) : null)), [signature]) // eslint-disable-line react-hooks/exhaustive-deps

  const entries = useLiveQuery(
    async () => {
      if (!apiCacheDb) return keys.map(() => undefined)
      const present = keys.filter((k): k is string => !!k)
      const rows = await apiCacheDb.entries.bulkGet(present)
      const byKey = new Map(present.map((k, i) => [k, rows[i]]))
      return keys.map((k) => (k ? byKey.get(k) : undefined))
    },
    [keys],
  )

  const [bodies, setBodies] = useState<(Body | undefined)[]>([])
  const [errors, setErrors] = useState<unknown[]>([])
  const [fetching, setFetching] = useState(0)
  const [networkSettled, setNetworkSettled] = useState(false)
  const mounted = useRef(true)
  useEffect(() => () => { mounted.current = false }, [])

  const fetchAll = useCallback(async (reload: boolean) => {
    setFetching((n) => n + 1)
    const settled = await Promise.allSettled(
      urls.map((url) => (url ? instance.get<Body>(url, reload ? { cachePolicy: "reload" } : undefined) : Promise.resolve(null))),
    )
    if (!mounted.current) return
    setBodies(settled.map((s) => (s.status === "fulfilled" && s.value ? s.value.data : undefined)))
    setErrors(settled.map((s) => {
      if (s.status === "rejected") return s.reason
      const body = s.value?.data
      return body && body.success === false ? new ApiResultError(body.message || "Request failed") : null
    }))
    setNetworkSettled(true)
    setFetching((n) => n - 1)
  }, [signature]) // eslint-disable-line react-hooks/exhaustive-deps

  // First load (and whenever the URLs change)
  useEffect(() => {
    setNetworkSettled(false)
    setBodies([])
    setErrors([])
    void fetchAll(policy === "network-first")
  }, [fetchAll, policy])

  // A write marked a stored copy we show stale (or logout cleared it): ask again, once per change,
  // and keep showing the old data meanwhile.
  const hadEntry = useRef<boolean[]>([])
  const staleSignature = entries
    ? entries.map((e, i) => (keys[i] && ((!e && hadEntry.current[i]) || e?.checkedAt === 0) ? `${keys[i]}@${e?.updatedAt ?? "gone"}` : "")).join("|")
    : ""
  useEffect(() => {
    if (entries) hadEntry.current = entries.map((e) => !!e)
  }, [entries])
  useEffect(() => {
    if (staleSignature.replace(/\|/g, "") && networkSettled) void fetchAll(false)
  }, [staleSignature]) // eslint-disable-line react-hooks/exhaustive-deps

  return useMemo(() => {
    const useStored = policy === "swr" || networkSettled
    const results = keys.map((key, i) => {
      if (!key) return undefined
      const stored = useStored ? (entries?.[i]?.data as Body | undefined) : undefined
      const body = stored ?? bodies[i]
      // a successful body always counts as data (a missing result becomes null)
      return body && body.success !== false ? (body.result === undefined ? null : body.result) : undefined
    })
    const hasData = (i: number) => results[i] !== undefined
    const firstError = keys.findIndex((key, i) => key && !hasData(i) && errors[i])
    const isLoading = keys.some((key, i) => key && !hasData(i) && !errors[i])
    const version = keys.map((key, i) => (key ? entries?.[i]?.updatedAt ?? (bodies[i] ? "net" : "none") : "-")).join(":")
    return {
      results: results as CachedApiState<T>["results"],
      isLoading,
      isRefreshing: fetching > 0,
      error: firstError >= 0 ? errors[firstError] : null,
      version,
      refresh: () => fetchAll(true),
    }
  }, [keys, entries, bodies, errors, fetching, networkSettled, policy, fetchAll])
}

/** One URL: `result` of its response. */
export function useCachedApi<T>(url: string | null | undefined, options?: CachedApiOptions) {
  const state = useCachedApis<[T]>([url], options)
  return { ...state, data: state.results[0] as T | undefined }
}

/**
 * For pages that read admin APIs with API.* inside an effect (not through useCachedApi): the
 * adapter serves them the stored copy at once and refreshes it in the background, and this
 * counter changes when such a refresh brought different data. Put it in the read effect's
 * dependencies so the page re-reads (from the fresh copy, at once) and shows the new data.
 * `match`: only refreshes of URLs containing one of these.
 *
 *   const cacheTick = useAdminCacheTick()
 *   React.useEffect(() => { API.getRoles().then(...) }, [cacheTick])
 */
export function useAdminCacheTick(match?: string[]): number {
  const [tick, setTick] = useState(0)
  const signature = match?.join("\n") ?? ""
  useEffect(() => {
    const patterns = signature ? signature.split("\n") : []
    let timer: ReturnType<typeof setTimeout> | undefined
    const off = onAdminCacheUpdate((url) => {
      if (patterns.length && !patterns.some((p) => url.includes(p))) return
      // several responses of one page refresh together: re-read once
      clearTimeout(timer)
      timer = setTimeout(() => setTick((n) => n + 1), 100)
    })
    return () => {
      off()
      clearTimeout(timer)
    }
  }, [signature])
  return tick
}
