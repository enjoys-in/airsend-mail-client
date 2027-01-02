/**
 * Custom webmail address + login branding of an organization (h-panel > Organization > Webmail address).
 * Shared by the API client (lib/api/handler.ts), the branded login page (v2) and the h-panel editor.
 */

/** The login page look of one organization. Every field is optional: null means "AirSend's default". */
export interface Branding {
    logo_light_url: string | null
    logo_dark_url: string | null
    banner_url: string | null
    favicon_url: string | null
    /** `#rrggbb` */
    accent_color: string | null
    title: string | null
    welcome_text: string | null
    support_url: string | null
    privacy_url: string | null
    /** White label: no "Powered by AirSend" footer. Only when the API says `footer_removable`. */
    hide_powered_by: boolean | null
}

export const EMPTY_BRANDING: Branding = {
    logo_light_url: null,
    logo_dark_url: null,
    banner_url: null,
    favicon_url: null,
    accent_color: null,
    title: null,
    welcome_text: null,
    support_url: null,
    privacy_url: null,
    hide_powered_by: null,
}

/** The fields of a `Branding`, in the order the editor shows them. */
export const BRANDING_FIELDS = Object.keys(EMPTY_BRANDING) as (keyof Branding)[]

/** Reads any answer into a full `Branding` (missing or wrongly typed fields become null). */
export function readBranding(value: unknown): Branding {
    const src = value && typeof value === "object" ? (value as Record<string, unknown>) : {}
    const out: Branding = { ...EMPTY_BRANDING }
    for (const key of BRANDING_FIELDS) {
        const v = src[key]
        if (key === "hide_powered_by") out.hide_powered_by = typeof v === "boolean" ? v : null
        else (out as unknown as Record<string, string | null>)[key] = typeof v === "string" && v.trim() ? v.trim() : null
    }
    return out
}

/** POST /organization/:id/branding/upload `kind`. */
export type BrandingAssetKind = "logo_light" | "logo_dark" | "banner" | "favicon"

/** none: no address; pending_dns: saved, the CNAME is not there yet; active: DNS right (HTTPS is issued on the first visit); error: DNS points elsewhere. */
export type WebDomainStatus = "none" | "pending_dns" | "active" | "error"

/** GET / PUT /organization/:id/web-domain and POST .../verify. */
export interface WebDomainState {
    hostname: string | null
    status: WebDomainStatus
    /**
     * The address answers right now (active, or `error` after having worked: a DNS blip doesn't lock people out).
     * An older API without the field: true when `active`.
     */
    served: boolean
    /** What the customer's CNAME must point at (custom.airsend.in). */
    cname_target: string
    dns: {
        /** What the CNAME points at now, if anything. */
        found: string | null
        ok: boolean
        checked_at: string | null
        message: string | null
    }
    /** `webmail.<verified domain>` for each verified domain of the organization. */
    suggestions: string[]
    /** The organization's owner is on Professional or Teams: the "Powered by AirSend" footer may be hidden. */
    footer_removable: boolean
    plan: string
    branding: Branding
}

export const DEFAULT_CNAME_TARGET = "custom.airsend.in"

const STATUSES: readonly WebDomainStatus[] = ["none", "pending_dns", "active", "error"]

/** Reads an answer (bare or in the API's `{ success, result }` envelope) into a full `WebDomainState`. */
export function readWebDomainState(value: unknown): WebDomainState {
    const raw = unwrap(value)
    const dns = raw.dns && typeof raw.dns === "object" ? (raw.dns as Record<string, unknown>) : {}
    const hostname = typeof raw.hostname === "string" && raw.hostname ? raw.hostname : null
    const status = STATUSES.includes(raw.status as WebDomainStatus) ? (raw.status as WebDomainStatus) : hostname ? "pending_dns" : "none"
    return {
        hostname,
        status: hostname ? status : "none",
        served: !!hostname && (typeof raw.served === "boolean" ? raw.served : status === "active"),
        cname_target: typeof raw.cname_target === "string" && raw.cname_target ? raw.cname_target : DEFAULT_CNAME_TARGET,
        dns: {
            found: typeof dns.found === "string" && dns.found ? dns.found : null,
            ok: dns.ok === true,
            checked_at: typeof dns.checked_at === "string" ? dns.checked_at : null,
            message: typeof dns.message === "string" && dns.message ? dns.message : null,
        },
        suggestions: Array.isArray(raw.suggestions) ? raw.suggestions.filter((s): s is string => typeof s === "string" && !!s) : [],
        footer_removable: raw.footer_removable === true,
        plan: typeof raw.plan === "string" ? raw.plan : "",
        branding: readBranding(raw.branding),
    }
}

/** GET /api/v1/public/branding?host= (no auth): the login page look for a custom webmail address. */
export interface PublicBranding {
    org: { id: string; name: string }
    hostname: string
    branding: Branding
    /** Show the "Powered by AirSend" footer. */
    powered_by: boolean
}

export function readPublicBranding(value: unknown): PublicBranding | null {
    const raw = unwrap(value)
    const org = raw.org && typeof raw.org === "object" ? (raw.org as Record<string, unknown>) : null
    if (!org || org.id == null) return null
    return {
        org: { id: String(org.id), name: typeof org.name === "string" ? org.name : "" },
        hostname: typeof raw.hostname === "string" ? raw.hostname : "",
        branding: readBranding(raw.branding),
        powered_by: raw.powered_by !== false,
    }
}

/** The API answers `{ success, result }`; the contract also allows the bare object. */
function unwrap(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== "object") return {}
    const obj = value as Record<string, unknown>
    if ("result" in obj && obj.result && typeof obj.result === "object" && ("success" in obj || "message" in obj)) {
        return obj.result as Record<string, unknown>
    }
    return obj
}

/** Only http(s) URLs (and same-origin paths) are ever put in an src, href or background. */
export function safeUrl(value: string | null | undefined): string | null {
    if (!value) return null
    const v = value.trim()
    if (v.startsWith("/") && !v.startsWith("//")) return v
    try {
        const u = new URL(v)
        return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null
    } catch {
        return null
    }
}
