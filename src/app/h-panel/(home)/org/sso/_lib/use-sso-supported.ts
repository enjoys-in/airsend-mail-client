"use client"

import { useEffect, useSyncExternalStore } from "react"
import { API } from "@/lib/api/handler"

/** sessionStorage: the answer for this tab session, so the org tab bar doesn't ask on every page. */
const KEY = "airsend_sso_supported"

let known: boolean | null = null
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
}

function readStored(): boolean | null {
    if (known !== null) return known
    try {
        const v = sessionStorage.getItem(KEY)
        return v === "1" ? true : v === "0" ? false : null
    } catch {
        return null
    }
}

/** `persist` false: for this page only (asked again on the next load). */
function store(value: boolean, persist = true) {
    known = value
    if (persist) {
        try {
            sessionStorage.setItem(KEY, value ? "1" : "0")
        } catch {
            /* private mode */
        }
    }
    listeners.forEach((l) => l())
}

/**
 * Does the API have the single sign-on endpoints? Asked once with the first organization: only a 404 (an older API)
 * hides the tab; any other answer shows it, a 403 too (someone else's organization: the page says so). No organization
 * yet: hidden for this page, asked again later. null while unknown.
 */
export function useSsoSupported(): boolean | null {
    const stored = useSyncExternalStore(subscribe, readStored, () => null)

    useEffect(() => {
        if (readStored() !== null) return
        ;(async () => {
            try {
                const res = await API.getOrganizations()
                const list: { id: string | number }[] = Array.isArray(res?.data?.result) ? res.data.result : Array.isArray(res?.data) ? res.data : []
                if (list.length === 0) return store(false, false)
                await API.adminGetOrgSso(String(list[0].id))
                store(true)
            } catch (error) {
                const status = (error as { response?: { status?: number } })?.response?.status
                // Network trouble: show the tab (the page says what's wrong) but ask again on the next load
                store(status !== 404, !!status)
            }
        })()
    }, [])

    return stored
}

/** The page saw the endpoints answer (or 404): keep the tab bar in step without asking again. */
export function rememberSsoSupported(value: boolean) {
    store(value)
}
