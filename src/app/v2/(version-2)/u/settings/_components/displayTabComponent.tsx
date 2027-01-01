"use client"

import React, { lazy } from 'react'
import { useSettingsStore } from '@/store/settings'
import { CustomEventKey, useCustomEvent } from '@/hooks/use-custom-event'
import { airsendDB } from '@/db'
import { syncUserSettings } from '@/lib/api/sync-user-settings'
import { useAppSelector } from '@/store/hooks'
import { MobileSettingsNav } from './mobile-settings-nav'
import { isSettingsKeyAllowed, isSettingsKeyReadOnly, ORG_SELF_GATED_SETTINGS_KEYS, settingsLabel } from '@/app/v2/(version-2)/_components/mail/settingsMenu'
import { SettingsReadOnlyContext } from './settings-read-only'
import { useFeatureAccess } from '@/hooks/use-feature-access'
import { Skeleton } from '@/components/ui/skeleton'
import { Lock, Settings2 } from 'lucide-react'

// Module-level lazy map – created once, never re-created on re-render
const componentMap: Record<string, React.LazyExoticComponent<React.ComponentType<{ email: string }>>> = {
    "account-and-password": lazy(() => import("./profileSettings")),
    "security": lazy(() => import("./securitySettings")),
    "ai-connectors": lazy(() => import("./aiConnectors")),
    "signatures": lazy(() => import("./signatures/display-signature")),
    "templates": lazy(() => import("./templates/mailTemplates")),
    "notifications": lazy(() => import("./notificationsSettings")),
    "appearance": lazy(() => import("./mailAppearance")),
    "calendar": lazy(() => import("./calendarSettings")),
    "contacts": lazy(() => import("./contactsSettings")),
    "shared-access": lazy(() => import("./sharedAccessSettings")),
    "identity-and-addresses": lazy(() => import("./identitySection")),
    "import-via-easy-switch": lazy(() => import("./importViaEasySwitch")),
    "messages-and-composing": lazy(() => import("./emailSettings")),
    "email-forwarding": lazy(() => import("./emailForwarding")),
    "folders-and-labels": lazy(() => import("./folderLabels")),
    "encryption-and-keys": lazy(() => import("./encryptionSettings")),
    "email-privacy": lazy(() => import("./configuration/emailPrivacy")),
    "imap-smtp": lazy(() => import("./configuration/imapSmtp")),
    "filters": lazy(() => import("./filters/emailFilter")),
    "email-config": lazy(() => import("./configuration/emailConfig")),
}

export const DisplayTabComponent = () => {
    const activeItem = useSettingsStore((s) => s.activeItem)
    const setSettings = useSettingsStore((s) => s.setSettings)
    const settings = useSettingsStore((s) => s.settings)
    const currAccount = useAppSelector((state) => state.accounts.currAccount)
    const { isRestrictedSettings, isGuest } = useFeatureAccess()

    const { listen } = useCustomEvent(CustomEventKey.SyncSettings)

    const effectiveKey = isSettingsKeyAllowed(activeItem, isRestrictedSettings, isGuest)
        ? activeItem
        : "appearance"
    const TabComponent = componentMap[effectiveKey]
    const readOnly = isSettingsKeyReadOnly(effectiveKey, isRestrictedSettings)
    const orgLimits = currAccount?.plan_info?.org_limits
    // What the admin turned off for this tab, said plainly above it
    const orgNote = effectiveKey === "email-forwarding" && orgLimits?.forwarding_allowed === false
        ? "Your organization admin has turned off forwarding for this mailbox."
        : effectiveKey === "email-config" && orgLimits?.catch_all_allowed
            ? "Your organization admin manages these settings. You can still change the catch-all for your domain."
            : effectiveKey === "messages-and-composing"
                ? "Your organization admin manages these settings. Voice dictation on this device is still yours to change."
                : "Your organization admin manages these settings. You can see them but not change them."
    const updateSettingsToStore = React.useCallback(
        async () => {
            if (!currAccount?.email) return
            const { success, value } = await airsendDB.getNestedItem("settings", currAccount?.email as string, "settings")
            if (success && value) {
                setSettings(value)
            }
        },
        [currAccount?.email, setSettings],
    )

    const fetchUser = async () => {
        const result = await syncUserSettings(currAccount?.domain_name)
        if (result) {
            setSettings(result)
        }
    }

    React.useEffect(() => {
        if (!settings) {
            updateSettingsToStore()
        }
    }, [currAccount?.email, settings, updateSettingsToStore])

    React.useEffect(() => {
        const unsubscribe = listen(fetchUser)
        return unsubscribe
    }, [listen])

    return (
        <div className="w-full">
            {/* Mobile / Tablet Tab Switcher */}
            <MobileSettingsNav />

            {/* Active Settings Tab View */}
            <React.Suspense fallback={<SettingsSkeleton title={settingsLabel(activeItem)} />}>
                {readOnly && componentMap[effectiveKey] !== undefined ? (
                    // Shown, not changeable: the organization admin sets these (the API refuses changes too)
                    <div className="space-y-3">
                        <div className="mx-auto flex max-w-4xl items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-muted-foreground">
                            <Lock className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                            {orgNote}
                        </div>
                        {ORG_SELF_GATED_SETTINGS_KEYS.has(effectiveKey) ? (
                            <SettingsReadOnlyContext.Provider value>
                                <TabComponent email={currAccount?.email ?? ""} />
                            </SettingsReadOnlyContext.Provider>
                        ) : (
                            <fieldset disabled aria-readonly className="contents">
                                <TabComponent email={currAccount?.email ?? ""} />
                            </fieldset>
                        )}
                    </div>
                ) : TabComponent ? (
                    <TabComponent email={currAccount?.email ?? ""} />
                ) : (
                    <SettingsSkeleton title={settingsLabel(activeItem)} />
                )}
            </React.Suspense>
        </div>
    )
}

function SettingsSkeleton({ title }: { title: string }) {
    return (
        <div className="w-full max-w-4xl mx-auto space-y-8 animate-in fade-in duration-200">
            {/* Header skeleton */}
            <div className="sticky top-0 md:top-12 md:group-has-[[data-collapsible=icon]]/sidebar-wrapper:top-11 z-30 bg-background/95 backdrop-blur-md supports-[backdrop-filter]:bg-background/80 pt-3 pb-4 sm:pt-4 sm:pb-5 border-b border-border/50 space-y-2 -mx-1 px-1 sm:-mx-2 sm:px-2">
                <div className="flex items-center gap-3">
                    <div className="size-8 rounded-xl bg-muted/70 flex items-center justify-center animate-pulse">
                        <Settings2 className="size-4 text-muted-foreground/60" />
                    </div>
                    <Skeleton className="h-8 w-48 sm:w-64 rounded-lg" />
                </div>
                <Skeleton className="h-4 w-72 sm:w-96 rounded-md ml-11" />
            </div>

            {/* Section card 1 */}
            <div className="rounded-2xl border border-border/60 bg-card/60 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border/40">
                    <Skeleton className="h-5 w-36 rounded-md" />
                    <Skeleton className="h-4 w-12 rounded-md" />
                </div>
                <div className="space-y-4 pt-1">
                    <div className="flex items-center justify-between py-2">
                        <div className="space-y-1.5 flex-1 max-w-md">
                            <Skeleton className="h-4 w-40 rounded" />
                            <Skeleton className="h-3 w-60 rounded" />
                        </div>
                        <Skeleton className="h-6 w-11 rounded-full" />
                    </div>
                    <div className="flex items-center justify-between py-2">
                        <div className="space-y-1.5 flex-1 max-w-md">
                            <Skeleton className="h-4 w-36 rounded" />
                            <Skeleton className="h-3 w-52 rounded" />
                        </div>
                        <Skeleton className="h-6 w-11 rounded-full" />
                    </div>
                </div>
            </div>

            {/* Section card 2 */}
            <div className="rounded-2xl border border-border/60 bg-card/60 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border/40">
                    <Skeleton className="h-5 w-44 rounded-md" />
                </div>
                <div className="space-y-3 pt-1">
                    <Skeleton className="h-10 w-full rounded-xl" />
                    <Skeleton className="h-10 w-full rounded-xl" />
                </div>
            </div>
        </div>
    )
}
