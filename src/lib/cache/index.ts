/**
 * Shared stale-while-revalidate API cache (IndexedDB `airsend-api-cache`).
 * React: `useCachedQuery` from "@/hooks/use-cached-query". Everything else from here.
 */
export { cacheKey, keyPrefix, normalizeScope, parseKey, stableStringify } from "./cache-key"
export {
  cachedFetch,
  clearQueryCache,
  configureNamespace,
  evictNow,
  getCached,
  invalidate,
  load,
  notModified,
  peek,
  removeCached,
  revalidate,
  setCached,
  subscribe,
  updateCached,
  withEtag,
  type CacheSnapshot,
  type CachedFetchOptions,
  type FetchContext,
  type FetchOutcome,
  type Fetcher,
  type NamespaceConfig,
} from "./query-cache"
export { accountScope, ApiResultError, axiosFetcher, jsonFetcher, type AxiosFetcherOptions } from "./fetchers"
export { assertCacheSafe, CacheSafetyError, findUnsafeField, isNeverCacheUrl, isPresignedUrl } from "./cache-safety"
