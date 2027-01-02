import { env } from "@/constants/config"
import { SiteConfig } from "@/constants/site"

/**
 * Is this one of AirSend's own hosts? Those show AirSend's own login and never ask the API for a custom look.
 * Any other host reaching the web app is (possibly) an organization's custom webmail address (CNAME to custom.airsend.in).
 *
 * Own: airsend.in and every subdomain of it (web., api., custom. …), the site URL and the API URL (APP_URL),
 * localhost / bare IPs / single-label names (development), and the optional `AIRSEND_OWN_HOSTS` runtime setting
 * (comma separated; `example.com` matches that host, `.example.com` also its subdomains) for other deployments.
 */
const BUILT_IN_SUFFIXES = ["airsend.in"]

/** Lower case, no port, no trailing dot; "" for nothing usable. */
export function normalizeHost(host: string | null | undefined): string {
    if (!host) return ""
    let h = host.split(",")[0].trim().toLowerCase()
    if (h.startsWith("[")) {
        // [::1]:3000
        const end = h.indexOf("]")
        return end > 0 ? h.slice(1, end) : ""
    }
    const colon = h.indexOf(":")
    if (colon >= 0 && h.indexOf(":", colon + 1) < 0) h = h.slice(0, colon)
    return h.replace(/\.$/, "")
}

function hostOfUrl(url: string): string {
    try {
        return url ? new URL(url).hostname.toLowerCase() : ""
    } catch {
        return ""
    }
}

function matches(host: string, rule: string): boolean {
    if (!rule) return false
    if (rule.startsWith(".")) return host === rule.slice(1) || host.endsWith(rule)
    return host === rule
}

export function isAirsendHost(rawHost: string | null | undefined): boolean {
    const host = normalizeHost(rawHost)
    // Nothing to go by: play safe and show AirSend's own login
    if (!host) return true
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return true
    if (!host.includes(".") || host.includes(":") || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true
    if (BUILT_IN_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`))) return true
    const known = [hostOfUrl(SiteConfig.url), hostOfUrl(env("APP_URL"))].filter(Boolean)
    if (known.includes(host)) return true
    const extra = env("AIRSEND_OWN_HOSTS")
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    return extra.some((rule) => matches(host, rule))
}
