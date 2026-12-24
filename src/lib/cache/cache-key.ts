/**
 * Cache keys are always scoped: `<account or mailbox>::<namespace>::<params>`.
 * The scope is lower-cased, so one account never reads another account's entries, and
 * invalidating `<scope>::<namespace>::` never touches another account.
 */

const SEP = "::"

/** JSON with sorted object keys, so `{a,b}` and `{b,a}` give the same key. Undefined fields are left out. */
export function stableStringify(value: unknown): string {
  if (value === undefined) return ""
  if (value === null || typeof value !== "object") return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map((v) => (v === undefined ? "null" : stableStringify(v))).join(",")}]`
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`
}

function checkPart(name: string, value: string): string {
  if (!value || !value.trim()) throw new Error(`cache key: empty ${name}`)
  if (value.includes(SEP)) throw new Error(`cache key: ${name} must not contain "${SEP}"`)
  return value.trim()
}

/** The scope part for an account or mailbox email (trimmed, lower-cased). */
export function normalizeScope(scope: string): string {
  return checkPart("scope", scope).toLowerCase()
}

/**
 * `cacheKey("Me@x.com", "mail:shared-mailboxes")` → `me@x.com::mail:shared-mailboxes::`
 * `cacheKey(me, "calendar:events", { cal: "c1", month: "2026-12" })` → `me@x.com::calendar:events::{"cal":"c1","month":"2026-12"}`
 * Strings are used as-is; objects and arrays are stable-stringified.
 */
export function cacheKey(scope: string, namespace: string, params?: unknown): string {
  const p = typeof params === "string" ? params : stableStringify(params)
  return `${normalizeScope(scope)}${SEP}${checkPart("namespace", namespace)}${SEP}${p}`
}

/** Prefix for `invalidate` / `removeCached`: one account, optionally one namespace. */
export function keyPrefix(scope: string, namespace?: string): string {
  return namespace ? `${normalizeScope(scope)}${SEP}${checkPart("namespace", namespace)}${SEP}` : `${normalizeScope(scope)}${SEP}`
}

export interface ParsedKey {
  scope: string
  ns: string
  params: string
}

/** Null for keys not built by cacheKey (for example the h-panel adapter's). */
export function parseKey(key: string): ParsedKey | null {
  const a = key.indexOf(SEP)
  if (a <= 0) return null
  const b = key.indexOf(SEP, a + SEP.length)
  if (b < 0) return null
  return { scope: key.slice(0, a), ns: key.slice(a + SEP.length, b), params: key.slice(b + SEP.length) }
}
