// The eviction rule of the blob cache, kept pure so it can be tested without a browser.

/** Total bytes kept on this device for recently opened files. */
export const BLOB_CACHE_MAX_BYTES = 250 * 1024 * 1024
/** Larger files are never cached (they would push out everything else). */
export const BLOB_CACHE_MAX_ENTRY_BYTES = 50 * 1024 * 1024

export interface LruEntry {
  key: string
  size: number
  lastUsed: number
}

/**
 * The keys to evict so the total fits in `maxBytes`: least recently used first. `keep` (the entry just written) goes
 * last, so a fresh entry survives when anything else can make room.
 */
export function pickEvictions(entries: readonly LruEntry[], maxBytes: number, keep?: string): string[] {
  let total = entries.reduce((sum, e) => sum + Math.max(0, e.size), 0)
  if (total <= maxBytes) return []
  const order = [...entries].sort((a, b) => {
    if (a.key === keep) return 1
    if (b.key === keep) return -1
    return a.lastUsed - b.lastUsed
  })
  const out: string[] = []
  for (const e of order) {
    if (total <= maxBytes) break
    out.push(e.key)
    total -= Math.max(0, e.size)
  }
  return out
}

/** Worth caching at all? */
export const isCacheableSize = (size: number) => size > 0 && size <= BLOB_CACHE_MAX_ENTRY_BYTES
