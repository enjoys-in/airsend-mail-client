import type { ApiCacheMeta } from "@/db/api-cache"

export interface NamespaceLimits {
  /** Bytes (approximate: JSON length) the namespace may hold. */
  maxBytes?: number
  /** Entries the namespace may hold. */
  maxEntries?: number
}

export interface EvictionLimits {
  /** All namespaces together. */
  totalBytes: number
  /** Limits of a namespace that has none of its own. */
  defaults: NamespaceLimits
  namespaces?: Record<string, NamespaceLimits>
}

export const DEFAULT_LIMITS: EvictionLimits = {
  totalBytes: 50 * 1024 * 1024,
  defaults: { maxBytes: 10 * 1024 * 1024, maxEntries: 2000 },
}

/**
 * Least-recently-used eviction: which keys to delete so every namespace is within its own caps
 * and everything together within `totalBytes`. Keys in `keep` (mounted right now) go last.
 */
export function planEviction(metas: ApiCacheMeta[], limits: EvictionLimits, keep: ReadonlySet<string> = new Set()): string[] {
  // oldest first; kept keys after every other key
  const order = [...metas].sort((a, b) => Number(keep.has(a.key)) - Number(keep.has(b.key)) || a.accessedAt - b.accessedAt)
  const evicted = new Set<string>()

  const byNs = new Map<string, ApiCacheMeta[]>()
  for (const m of order) {
    const list = byNs.get(m.ns)
    if (list) list.push(m)
    else byNs.set(m.ns, [m])
  }
  for (const [ns, list] of byNs) {
    const cap = { ...limits.defaults, ...limits.namespaces?.[ns] }
    let bytes = list.reduce((s, m) => s + m.size, 0)
    let count = list.length
    for (const m of list) {
      const over = (cap.maxBytes !== undefined && bytes > cap.maxBytes) || (cap.maxEntries !== undefined && count > cap.maxEntries)
      if (!over) break
      evicted.add(m.key)
      bytes -= m.size
      count -= 1
    }
  }

  let total = order.reduce((s, m) => (evicted.has(m.key) ? s : s + m.size), 0)
  for (const m of order) {
    if (total <= limits.totalBytes) break
    if (evicted.has(m.key)) continue
    evicted.add(m.key)
    total -= m.size
  }
  return order.filter((m) => evicted.has(m.key)).map((m) => m.key)
}
