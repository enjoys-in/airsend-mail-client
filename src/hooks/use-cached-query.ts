"use client"

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react"
import {
  EMPTY_SNAPSHOT,
  load,
  peek,
  register,
  revalidate,
  setCached,
  subscribe,
  updateCached,
  type CacheSnapshot,
  type Fetcher,
} from "@/lib/cache/query-cache"

export interface UseCachedQueryOptions<T> {
  /** False: no read, no request (also when the key or fetcher is null). */
  enabled?: boolean
  /** A copy the API confirmed this recently is not re-asked on mount. Default 5 s (route changes). */
  staleTime?: number
  /** Re-ask every `refreshInterval` ms while the page is visible. */
  refreshInterval?: number
  /** Default true. */
  revalidateOnMount?: boolean
  /** Default true (throttled to once per 5 s per key). */
  revalidateOnFocus?: boolean
  /** Default true. */
  revalidateOnReconnect?: boolean
  /**
   * Called when the value shown changes: first with the stored copy ("cache"), then with the API's
   * answer ("network") when it differs. Feed it into a Zustand / Redux store that other code reads.
   */
  onData?: (data: T, source: "cache" | "network") => void
}

export interface CachedQueryResult<T> {
  /** The stored copy at once, then the API's answer. */
  data: T | undefined
  /** No value yet (no stored copy, API not answered, no error). Show a skeleton only then. */
  isLoading: boolean
  /** Showing a copy the API has not confirmed in this tab yet (or marked stale). */
  isStale: boolean
  /** The API is being asked. */
  isRevalidating: boolean
  /** Last error from the API (data, if any, stays). */
  error: unknown
  /** When `data` last changed (0 when none). */
  updatedAt: number
  /** Ask the API now. */
  revalidate: () => Promise<T | undefined>
  /** Replace or patch the cached value (optimistic update); every subscriber sees it. */
  mutate: (next: T | ((current: T | undefined) => T | undefined)) => Promise<void>
}

const noop = () => undefined

/**
 * Stale-while-revalidate read through the IndexedDB API cache (lib/cache/query-cache.ts): the
 * stored copy renders at once, the API is asked in the background (on mount, focus, reconnect and
 * every `refreshInterval`, one request per key at a time), and the answer updates IndexedDB, every
 * component showing the key (other tabs too) and `onData`.
 *
 *   const key = email ? cacheKey(email, "mail:shared-mailboxes") : null
 *   const { data, isLoading } = useCachedQuery(key, () => API.getSharedMailboxes().then((r) => r.data.result ?? []))
 */
export function useCachedQuery<T>(key: string | null | undefined, fetcher: Fetcher<T> | null | undefined, options: UseCachedQueryOptions<T> = {}): CachedQueryResult<T> {
  const active = !!key && !!fetcher && options.enabled !== false
  const activeKey = active ? key : null
  const staleTime = options.staleTime ?? 5000
  const focus = options.revalidateOnFocus !== false
  const reconnect = options.revalidateOnReconnect !== false
  const onMount = options.revalidateOnMount !== false

  // The latest fetcher and onData, without re-running effects when callers pass new closures
  const fetcherRef = useRef(fetcher)
  const onDataRef = useRef(options.onData)
  useEffect(() => {
    fetcherRef.current = fetcher
    onDataRef.current = options.onData
  })
  const stableFetcher = useCallback<Fetcher<T>>((ctx) => {
    const f = fetcherRef.current
    if (!f) return Promise.reject(new Error("useCachedQuery: no fetcher"))
    return f(ctx)
  }, [])

  const subscribeKey = useCallback((cb: () => void) => (activeKey ? subscribe(activeKey, cb) : noop), [activeKey])
  const snap = useSyncExternalStore(
    subscribeKey,
    () => (activeKey ? peek<T>(activeKey) : (EMPTY_SNAPSHOT as CacheSnapshot<T>)),
    () => EMPTY_SNAPSHOT as CacheSnapshot<T>,
  )

  useEffect(() => {
    if (!activeKey) return
    const unregister = register(activeKey, { fetcher: stableFetcher as Fetcher<unknown>, revalidateOnFocus: focus, revalidateOnReconnect: reconnect })
    let cancelled = false
    void load<T>(activeKey).then((s) => {
      if (cancelled || !onMount) return
      if (!s.has || Date.now() - s.checkedAt > staleTime) revalidate(activeKey, stableFetcher).catch(noop)
    })
    return () => {
      cancelled = true
      unregister()
    }
  }, [activeKey, stableFetcher, focus, reconnect, onMount, staleTime])

  const interval = options.refreshInterval ?? 0
  useEffect(() => {
    if (!activeKey || interval <= 0) return
    const id = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") revalidate(activeKey, stableFetcher).catch(noop)
    }, interval)
    return () => clearInterval(id)
  }, [activeKey, interval, stableFetcher])

  // onData: once per distinct value shown
  const lastHash = useRef<string | null>(null)
  useEffect(() => {
    if (!snap.has || lastHash.current === `${activeKey}#${snap.hash}`) return
    lastHash.current = `${activeKey}#${snap.hash}`
    onDataRef.current?.(snap.data as T, snap.confirmed ? "network" : "cache")
  }, [activeKey, snap.has, snap.hash, snap.data, snap.confirmed])

  const doRevalidate = useCallback(() => (activeKey ? revalidate(activeKey, stableFetcher) : Promise.resolve(undefined)), [activeKey, stableFetcher])
  const mutate = useCallback(
    (next: T | ((current: T | undefined) => T | undefined)) => {
      if (!activeKey) return Promise.resolve()
      return typeof next === "function" ? updateCached<T>(activeKey, next as (c: T | undefined) => T | undefined) : setCached<T>(activeKey, next)
    },
    [activeKey],
  )

  return {
    data: snap.has ? snap.data : undefined,
    isLoading: !!activeKey && !snap.has && !snap.error,
    isStale: snap.has && (!snap.confirmed || snap.checkedAt === 0),
    isRevalidating: snap.fetching,
    error: snap.error,
    updatedAt: snap.updatedAt,
    revalidate: doRevalidate,
    mutate,
  }
}
