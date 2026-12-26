"use client"

import { useEffect, useMemo } from "react"
import { contactsConfig } from "@/lib/contacts/cards"
import { syncContacts } from "@/lib/contacts/sync"
import { useSettingsStore } from "@/store/settings"

/** How often a visible tab looks whether a sync is due; the setting says how often one is. */
const LOOK_EVERY_MS = 60 * 1000
/** The first look waits for the page's own requests. */
const FIRST_LOOK_MS = 8 * 1000

/** The account's contacts settings, whole. */
export function useContactsConfig() {
    const stored = useSettingsStore((s) => s.settings?.calender_config?.contacts)
    return useMemo(() => contactsConfig(stored), [stored])
}

/** Keeps the signed-in account's contacts in step while the app is open (lib/contacts/sync.ts). */
export function useContactsSync(email: string | null | undefined, mid: string | null | undefined) {
    const config = useContactsConfig()
    const ready = useSettingsStore((s) => Boolean(s.settings))

    useEffect(() => {
        if (!email || !mid || !ready) return
        const look = () => {
            if (document.visibilityState !== "visible" || !navigator.onLine) return
            // Its failure is kept for Settings → Contacts: nothing here waits for it
            syncContacts(email, config).catch(() => { })
        }
        const first = setTimeout(look, FIRST_LOOK_MS)
        const every = setInterval(look, LOOK_EVERY_MS)
        document.addEventListener("visibilitychange", look)
        return () => {
            clearTimeout(first)
            clearInterval(every)
            document.removeEventListener("visibilitychange", look)
        }
    }, [email, mid, ready, config])
}
