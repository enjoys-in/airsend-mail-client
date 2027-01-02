"use client"

import { useEffect, useState } from "react"
import { API } from "@/lib/api/handler"
import { isAirsendHost, normalizeHost } from "./own-hosts"
import { readPublicBranding, type PublicBranding } from "./types"

/** sessionStorage: one answer per host and tab session (the look rarely changes; a new tab reads it again). */
const KEY = "airsend_host_branding:"

const memory = new Map<string, PublicBranding | null>()

function stored(host: string): PublicBranding | null | undefined {
    if (memory.has(host)) return memory.get(host)
    try {
        const raw = sessionStorage.getItem(KEY + host)
        if (raw == null) return undefined
        const value = raw === "null" ? null : readPublicBranding(JSON.parse(raw))
        memory.set(host, value)
        return value
    } catch {
        return undefined
    }
}

/**
 * Inside the app: the organization's look when it is opened on its custom webmail address, else null.
 * AirSend's own hosts never ask the API.
 */
export function useHostBranding(): PublicBranding | null {
    const [branding, setBranding] = useState<PublicBranding | null>(null)

    useEffect(() => {
        const host = normalizeHost(window.location.host)
        if (isAirsendHost(host)) return
        const known = stored(host)
        if (known !== undefined) {
            setBranding(known)
            return
        }
        let alive = true
        API.getPublicBranding(host).then((value) => {
            memory.set(host, value)
            try {
                sessionStorage.setItem(KEY + host, JSON.stringify(value))
            } catch {
                /* private mode: asked again next time */
            }
            if (alive) setBranding(value)
        })
        return () => {
            alive = false
        }
    }, [])

    return branding
}
