"use client"

import { useEffect, useState } from "react"
import { API } from "@/lib/api/handler"

/** sessionStorage: the answer for this tab session, so the org tab bar doesn't ask on every page. */
const KEY = "airsend_web_domain_supported"

let known: boolean | null = null

function readStored(): boolean | null {
    if (known !== null) return known
    try {
        const v = sessionStorage.getItem(KEY)
        return v === "1" ? true : v === "0" ? false : null
    } catch {
        return null
    }
}

function store(value: boolean) {
    known = value
    try {
        sessionStorage.setItem(KEY, value ? "1" : "0")
    } catch {
        /* private mode */
    }
}

/**
 * Does the API have the webmail-address endpoints? Asked once with the first organization: only a 404 (an older API)
 * hides the feature; any other answer shows it (the page reports real errors). No organization: nothing to set up.
 * null while unknown.
 */
export function useWebDomainSupported(): boolean | null {
    const [supported, setSupported] = useState<boolean | null>(null)

    useEffect(() => {
        const stored = readStored()
        if (stored !== null) {
            setSupported(stored)
            return
        }
        let alive = true
        ;(async () => {
            let value = true
            try {
                const res = await API.getOrganizations()
                const list: { id: string | number }[] = Array.isArray(res?.data?.result) ? res.data.result : Array.isArray(res?.data) ? res.data : []
                // No organization yet: hide, but ask again once one exists
                if (list.length === 0) {
                    if (alive) setSupported(false)
                    return
                }
                await API.adminGetOrgWebDomain(String(list[0].id))
            } catch (error: any) {
                if (error?.response?.status === 404) value = false
                // Network trouble: show the tab (the page says what's wrong) but ask again next time
                else if (!error?.response) {
                    if (alive) setSupported(true)
                    return
                }
            }
            store(value)
            if (alive) setSupported(value)
        })()
        return () => {
            alive = false
        }
    }, [])

    return supported
}

/** The page saw the endpoints answer (or 404): keep the tab bar in step without asking again. */
export function rememberWebDomainSupported(value: boolean) {
    store(value)
}
