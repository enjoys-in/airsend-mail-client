import type { Tone } from "@/components/h-panel/kit"
import { isValidHexColor } from "@/lib/themes/theme-catalog"
import type { Branding, BrandingAssetKind, WebDomainStatus } from "@/lib/branding/types"

// The shapes the API answers live with the API client (lib/branding/types.ts); this adds what the page needs.
export type { Branding, BrandingAssetKind, PublicBranding, WebDomainState, WebDomainStatus } from "@/lib/branding/types"
export { EMPTY_BRANDING, BRANDING_FIELDS, readBranding, DEFAULT_CNAME_TARGET } from "@/lib/branding/types"

export const TITLE_MAX = 60
export const WELCOME_MAX = 160

/** POST /organization/:id/branding/upload limits (checked here too, so a wrong file fails before the upload). */
export const ASSET_MAX_BYTES = 2 * 1024 * 1024
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/svg+xml", "image/webp"]
const ICON_TYPES = ["image/x-icon", "image/vnd.microsoft.icon"]

export const ASSETS: Record<BrandingAssetKind, { label: string; hint: string; field: keyof Branding; types: string[]; accept: string }> = {
    logo_light: {
        label: "Logo (light background)",
        hint: "Shown on the light sign-in page. A wide logo about 40 px high reads best.",
        field: "logo_light_url",
        types: IMAGE_TYPES,
        accept: ".png,.jpg,.jpeg,.svg,.webp",
    },
    logo_dark: {
        label: "Logo (dark background)",
        hint: "Optional. Used in dark mode; without it the light logo is used.",
        field: "logo_dark_url",
        types: IMAGE_TYPES,
        accept: ".png,.jpg,.jpeg,.svg,.webp",
    },
    banner: {
        label: "Background image",
        hint: "Optional. Fills the page behind the sign-in card, e.g. 1920 × 1080.",
        field: "banner_url",
        types: IMAGE_TYPES,
        accept: ".png,.jpg,.jpeg,.svg,.webp",
    },
    favicon: {
        label: "Browser tab icon",
        hint: "Square, 32 × 32 or larger. ICO works too.",
        field: "favicon_url",
        types: [...IMAGE_TYPES, ...ICON_TYPES],
        accept: ".png,.jpg,.jpeg,.svg,.webp,.ico",
    },
}

/** Why a file can't be used, or null. (Some browsers give .ico files no type: the extension decides then.) */
export function assetProblem(kind: BrandingAssetKind, file: File): string | null {
    if (file.size > ASSET_MAX_BYTES) return "The file is larger than 2 MB."
    const meta = ASSETS[kind]
    const ext = file.name.toLowerCase().split(".").pop() ?? ""
    const typeOk = file.type ? meta.types.includes(file.type) : meta.accept.split(",").includes(`.${ext}`)
    if (!typeOk) return kind === "favicon" ? "Use a PNG, JPEG, SVG, WebP or ICO file." : "Use a PNG, JPEG, SVG or WebP file."
    return null
}

export const STATUS_META: Record<WebDomainStatus, { label: string; tone: Tone }> = {
    none: { label: "Not set", tone: "neutral" },
    pending_dns: { label: "Waiting for DNS", tone: "amber" },
    active: { label: "Active", tone: "green" },
    error: { label: "Problem", tone: "red" },
}

/** A host name of at least three labels (webmail.example.com): letters, digits and hyphens, no scheme, path or port. */
export function hostnameProblem(value: string): string | null {
    const host = value.trim().toLowerCase().replace(/\.$/, "")
    if (!host) return "Enter an address, e.g. webmail.yourcompany.com."
    if (/^[a-z]+:\/\//.test(host) || /[/:?#@\s]/.test(host)) return "Enter only the address, without https:// or a path."
    if (host.length > 253) return "That address is too long."
    const labels = host.split(".")
    if (labels.length < 3) return "Use a subdomain, e.g. webmail.yourcompany.com (the domain itself keeps receiving mail)."
    if (!labels.every((l) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l))) return "Use only letters, digits, hyphens and dots."
    return null
}

/** Cleans what was typed or pasted (a full URL becomes its host). */
export function cleanHostname(value: string): string {
    let v = value.trim().toLowerCase()
    try {
        if (/^[a-z]+:\/\//.test(v)) v = new URL(v).hostname
    } catch {
        /* checked by hostnameProblem */
    }
    return v.replace(/\/.*$/, "").replace(/\.$/, "")
}

/** A support / privacy link: https (or http) with a host. */
export function urlProblem(value: string | null): string | null {
    if (!value) return null
    try {
        const u = new URL(value)
        if (u.protocol !== "https:" && u.protocol !== "http:") return "Use a link that starts with https://."
        if (!u.hostname.includes(".")) return "That doesn't look like a web address."
        return null
    } catch {
        return "Use a full link, e.g. https://yourcompany.com/help."
    }
}

/** Every problem of a branding form, by field. */
export function brandingProblems(b: Branding): Partial<Record<keyof Branding, string>> {
    const out: Partial<Record<keyof Branding, string>> = {}
    if (b.accent_color && !isValidHexColor(b.accent_color)) out.accent_color = "Use a colour like #2563eb."
    if (b.title && b.title.length > TITLE_MAX) out.title = `At most ${TITLE_MAX} characters.`
    if (b.welcome_text && b.welcome_text.length > WELCOME_MAX) out.welcome_text = `At most ${WELCOME_MAX} characters.`
    const support = urlProblem(b.support_url)
    if (support) out.support_url = support
    const privacy = urlProblem(b.privacy_url)
    if (privacy) out.privacy_url = privacy
    return out
}

/** Blank text fields are null, text is trimmed (what is compared and sent). */
export function normalizeBranding(b: Branding): Branding {
    const out = { ...b }
    for (const key of Object.keys(out) as (keyof Branding)[]) {
        const v = out[key]
        if (typeof v === "string") (out as Record<string, unknown>)[key] = v.trim() || null
    }
    if (out.accent_color) out.accent_color = out.accent_color.toLowerCase()
    // Never set and off are the same
    out.hide_powered_by = out.hide_powered_by === true
    return out
}

/** The fields that differ (what a save sends). */
export function brandingChanges(saved: Branding, draft: Branding): Partial<Branding> {
    const a = normalizeBranding(saved)
    const b = normalizeBranding(draft)
    const out: Partial<Branding> = {}
    for (const key of Object.keys(b) as (keyof Branding)[]) {
        if ((a[key] ?? null) !== (b[key] ?? null)) (out as Record<string, unknown>)[key] = b[key]
    }
    return out
}
