/**
 * What must never be persisted in the browser cache: real secrets. Metadata, lists and settings
 * are fine (the UI only shows metadata); tokens, MFA/TOTP secrets, passwords, private/encryption
 * keys, API keys and secrets, join tokens and presigned (expiring) URLs are not.
 *
 * Two guards:
 * - by endpoint (`isNeverCacheUrl`), for the fetch helpers;
 * - by content (`findUnsafeField`), run on every value before it is written: a field named like a
 *   secret holding a string, or a presigned URL anywhere in the value.
 * In development an unsafe value throws (CacheSafetyError), so the mistake is seen at once; in
 * production the value is simply not persisted.
 */

export class CacheSafetyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "CacheSafetyError"
  }
}

/** Endpoints whose responses are never cached. */
const NEVER_CACHE_URLS: RegExp[] = [
  /\/auth(\/|\?|$)/i, // login, logout, sessions, OAuth, better-auth
  /\/(login|logout|sessions?|get-session|refresh-token|id-token)(\/|\?|$)/i,
  /\/(oauth|token|tokens)(\/|\?|$)/i,
  /\/(mfa|totp|2fa|otp)\/(setup|enroll|enable|secret|verify|recovery|backup)/i,
  /\/mail-keys(\/|\?|$)/i, // mailbox private keys
  /\/api-keys?(\/|\?|$)/i,
  /\/mcp\/(keys|authorize)(\/|\?|$)/i,
  /\/secrets?(\/|\?|$)/i,
  /\/(presign|presigned|signed-url|download-url)/i,
  /\/download(\/|\?|$)/i, // expiring download links / binaries
  /\/invite\/verify\//i, // one-time invite links
  /\/invitation\/public\//i,
  /\/guest-links?(\/|\?|$)/i,
  /\/app-passwords\/.+\/reveal/i,
]

export function isNeverCacheUrl(url: string): boolean {
  return NEVER_CACHE_URLS.some((re) => re.test(url))
}

const norm = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "")

/** Normalised field names that look secret but are not (pagination and sync cursors). */
const ALLOWED = new Set([
  "pagetoken",
  "nextpagetoken",
  "prevpagetoken",
  "previouspagetoken",
  "nexttoken",
  "synctoken",
  "cursortoken",
  "continuationtoken",
  "tokentype",
])
/** Field name ends with one of these… */
const SUFFIXES = ["token", "secret", "password", "passwd", "apikey", "privatekey", "encryptionkey", "sessionkey", "signingkey", "passphrase", "recoverycodes", "backupcodes"]
/** …or contains one of these. */
const CONTAINS = ["privatekey", "totp", "otpauth", "clientsecret"]

function isSecretName(name: string): boolean {
  const n = norm(name)
  if (!n || ALLOWED.has(n)) return false
  return SUFFIXES.some((s) => n.endsWith(s)) || CONTAINS.some((s) => n.includes(s))
}

function holdsSecret(value: unknown): boolean {
  if (typeof value === "string") return value.length > 0
  if (Array.isArray(value)) return value.some((v) => typeof v === "string" && v.length > 0)
  return false
}

/** Presigned / expiring URLs (S3, GCS, CloudFront, Azure SAS). */
export function isPresignedUrl(value: string): boolean {
  if (value.length > 8192 || !/^https?:\/\//i.test(value) || !value.includes("?")) return false
  const q = value.slice(value.indexOf("?"))
  return (
    /[?&]X-Amz-(Signature|Credential)=/i.test(q) ||
    /[?&]X-Goog-(Signature|Credential)=/i.test(q) ||
    (/[?&]Signature=/.test(q) && /[?&](Expires|Key-Pair-Id)=/.test(q)) ||
    (/[?&]sig=/.test(q) && /[?&]se=/.test(q))
  )
}

const NODE_BUDGET = 200_000
const MAX_DEPTH = 24

/** Path of the first secret-looking field (`result.items[2].token`), or null. */
export function findUnsafeField(value: unknown): string | null {
  let budget = NODE_BUDGET
  const walk = (v: unknown, path: string, depth: number): string | null => {
    if (--budget < 0 || depth > MAX_DEPTH) return null
    if (typeof v === "string") return isPresignedUrl(v) ? `${path || "(value)"} (presigned URL)` : null
    if (!v || typeof v !== "object") return null
    if (Array.isArray(v)) {
      for (let i = 0; i < v.length; i++) {
        const hit = walk(v[i], `${path}[${i}]`, depth + 1)
        if (hit) return hit
      }
      return null
    }
    for (const [k, child] of Object.entries(v as Record<string, unknown>)) {
      const p = path ? `${path}.${k}` : k
      if (isSecretName(k) && holdsSecret(child)) return p
      const hit = walk(child, p, depth + 1)
      if (hit) return hit
    }
    return null
  }
  return walk(value, "", 0)
}

const isProduction = () => process.env.NODE_ENV === "production"
const warned = new Set<string>()

/**
 * True when `value` may be persisted. In development an unsafe value throws CacheSafetyError;
 * in production it returns false (warned once per label) and the caller keeps it in memory only.
 */
export function assertCacheSafe(value: unknown, label: string): boolean {
  const field = findUnsafeField(value)
  if (!field) return true
  const message = `Refusing to cache ${label}: "${field}" looks like a secret. Strip it from the cached value or do not cache this endpoint.`
  if (!isProduction()) throw new CacheSafetyError(message)
  if (!warned.has(label)) {
    warned.add(label)
    console.warn(message)
  }
  return false
}
