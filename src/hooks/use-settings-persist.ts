"use client"

import { useCallback, useRef, useState } from "react"
import { airsendDB } from "@/db"
import { useSettingsStore } from "@/store/settings"
import type { AccountSettings } from "@/lib/types/account-settings.interface"
import { useFeatureAccess } from "@/hooks/use-feature-access"
import { useAppSelector } from "@/store/hooks"
import { memberMayWriteSetting } from "@/lib/org-managed-settings"
import { toast } from "sonner"

type SettingsPath = `settings.${string}`

/**
 * Centralized hook for reading & writing settings.
 *
 * How the save flow works:
 * 1. Component calls `save(path, data)` or `saveMultiple(updates)`
 * 2. This writes to IDB via airsendDB
 * 3. dexie-observable fires a change event
 * 4. IdbSyncHookApi catches it and pushes the full payload to the API
 * 5. Zustand store is updated so the UI stays in sync
 *
 * @param email  The current user's email (IDB primary key)
 */
export function useSettingsPersist(email: string | undefined | null) {
    const setSettings = useSettingsStore((s) => s.setSettings)
    const settings = useSettingsStore((s) => s.settings)
    const [isSaving, setIsSaving] = useState(false)
    const savingRef = useRef(false)
    const { isRestrictedSettings } = useFeatureAccess()
    // Aliases: a member whose admin allows it adds their own (the API checks the count and the domains)
    const aliasesAllowed = useAppSelector((s) => !!s.accounts?.currAccount?.plan_info?.org_limits?.aliases_allowed)
    /**
     * An organization member (or guest) changes only what their admin doesn't set in h-panel (lib/org-managed-settings,
     * the API's rule too): checked here as well, so a hidden setting changed through the page's DOM changes nothing,
     * not even for a moment on this device.
     */
    const memberMayWrite = useCallback(
        (path: string, next: unknown) => {
            if (!isRestrictedSettings) return true
            const column = path.replace(/^settings\./, "").split(".")[0]
            const current = (useSettingsStore.getState().settings as unknown as Record<string, unknown> | null)?.[column]
            return memberMayWriteSetting(path, next, current, { aliasesAllowed })
        },
        [isRestrictedSettings, aliasesAllowed],
    )

    /**
     * Save a single nested settings path.
     * @example save("email_privacy", { autoShowImages: true, block_email_tracking: false })
     */
    const save = useCallback(
        async <K extends keyof AccountSettings>(
            key: K,
            data: AccountSettings[K],
        ) => {
            if (!email || savingRef.current) return
            if (!memberMayWrite(String(key), data)) {
                toast.error("Your organization admin manages this setting")
                return
            }
            savingRef.current = true
            setIsSaving(true)
            try {
                await airsendDB.updateNestedItem(
                    "settings",
                    email,
                    `settings.${key}` as any,
                    data as any,
                )
                setSettings({ [key]: data } as Partial<AccountSettings>)
            } finally {
                savingRef.current = false
                setIsSaving(false)
            }
        },
        [email, setSettings, memberMayWrite],
    )

    /**
     * Save multiple nested paths at once.
     * @example saveMultiple({ "settings.imap_config": {...}, "settings.smtp_config": {...} })
     */
    const saveMultiple = useCallback(
        async (
            updates: Record<string, any>,
            storeUpdates?: Partial<AccountSettings>,
        ) => {
            if (!email || savingRef.current) return
            const blocked = Object.entries(updates).some(([path, value]) => !memberMayWrite(path, value))
            if (blocked) {
                toast.error("Your organization admin manages these settings")
                return
            }
            savingRef.current = true
            setIsSaving(true)
            try {
                await airsendDB.updateMultipleNestedItems(
                    "settings",
                    email,
                    updates,
                )
                if (storeUpdates) {
                    setSettings(storeUpdates)
                }
            } finally {
                savingRef.current = false
                setIsSaving(false)
            }
        },
        [email, setSettings, memberMayWrite],
    )

    return {
        settings,
        setSettings,
        save,
        saveMultiple,
        isSaving,
    }
}
