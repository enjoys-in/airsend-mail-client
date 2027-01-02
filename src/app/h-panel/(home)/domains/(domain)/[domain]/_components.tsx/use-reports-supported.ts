"use client"

import { useEffect, useSyncExternalStore } from "react"
import { API } from "@/lib/api/handler"
import { httpStatusOf } from "@/lib/types/domain-tools"

/** sessionStorage: the answer for this tab session, so the domain tab bar doesn't ask on every page. */
const KEY = "airsend_dmarc_reports_supported"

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
 * Does the API have the DMARC reports endpoints? Asked once (a 1-day summary of this domain): only a 404 (an older
 * API) hides the Reports tab; any other answer shows it (the page reports real errors). null while unknown.
 */
export function useReportsSupported(domainId: string): boolean | null {
    const stored = useSyncExternalStore(subscribe, readStored, () => null)

    useEffect(() => {
        if (readStored() !== null) return
        API.adminGetDmarcSummary(domainId, 1)
            .then(() => store(true))
            .catch((error) => {
                const status = httpStatusOf(error)
                // Network trouble: show the tab (the page says what's wrong) but ask again on the next load
                store(status !== 404, !!status)
            })
    }, [domainId])

    return stored
}

/** The Reports page saw the endpoints answer (or 404): keep the tab bar in step without asking again. */
export function rememberReportsSupported(value: boolean) {
    store(value)
}
