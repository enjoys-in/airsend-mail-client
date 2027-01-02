// Server only (next/headers).
import { cache } from "react"
import { headers } from "next/headers"
import { isAirsendHost, normalizeHost } from "./own-hosts"
import { readPublicBranding, type PublicBranding } from "./types"

/** How long a host's look is reused before the API is asked again (seconds). */
const REVALIDATE_SECONDS = 300
/** The login must never wait on this: a slow API means AirSend's own login. */
const TIMEOUT_MS = 2500

/** The host the browser asked for (Caddy keeps Host; a proxy in front may set X-Forwarded-Host). */
export async function requestHost(): Promise<string> {
    const h = await headers()
    return normalizeHost(h.get("x-forwarded-host") || h.get("host"))
}

/**
 * The custom login look for the host of this request, or null: an AirSend host (never asks the API), a host the API
 * doesn't know (404), an API without this endpoint, or any error. Deduplicated per request (page + metadata).
 */
export const getHostBranding = cache(async (): Promise<PublicBranding | null> => {
    const host = await requestHost()
    if (isAirsendHost(host)) return null
    const base = process.env.APP_URL
    if (!base) return null
    try {
        const res = await fetch(`${base.replace(/\/$/, "")}/api/v1/public/branding?host=${encodeURIComponent(host)}`, {
            headers: { Accept: "application/json", "X-App-Name": "AirSend" },
            next: { revalidate: REVALIDATE_SECONDS, tags: [`branding:${host}`] },
            signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        if (!res.ok) return null
        return readPublicBranding(await res.json())
    } catch {
        return null
    }
})
