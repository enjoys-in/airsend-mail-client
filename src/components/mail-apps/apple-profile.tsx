"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import Cookies from "js-cookie"
import { Download, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { readAccessToken } from "@/lib/api/access-token"
import { cn } from "@/lib/utils"

const FILE_NAME = "AirSend.mobileconfig"
const MIME = "application/x-apple-aspen-config"

/** A hint that someone is signed in here (the access_token cookie itself may be httpOnly and unreadable). */
function hasSessionHint(): boolean {
    if (typeof window === "undefined") return false
    try {
        return !!(readAccessToken() || Cookies.get("shield_user") || localStorage.getItem("shield_user"))
    } catch {
        return false
    }
}

function saveBlob(blob: Blob) {
    const url = URL.createObjectURL(blob.type === MIME ? blob : new Blob([blob], { type: MIME }))
    const a = document.createElement("a")
    a.href = url
    a.download = FILE_NAME
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Sign-in changes reload the page, so the hint is read once per render, never subscribed to. */
const noSubscription = () => () => {}
const noHint = () => false

const statusOf = (error: unknown) => (error as { response?: { status?: number } })?.response?.status

/**
 * The signed-in user's Apple Mail profile (GET /api/v1/mail-apps/apple.mobileconfig). Asked once on mount: `available`
 * is null while asking, false when the API doesn't have it (404) or nobody is signed in (401), else true. Other
 * failures keep the button (the click asks again and says what went wrong).
 * `signedInOnly`: don't ask at all without a sign-in hint (public pages).
 */
export function useAppleMailProfile({ signedInOnly = false }: { signedInOnly?: boolean } = {}) {
    const { toast } = useToast()
    const [available, setAvailable] = useState<boolean | null>(null)
    const [busy, setBusy] = useState(false)
    const profile = useRef<Blob | null>(null)
    const hint = useSyncExternalStore(noSubscription, hasSessionHint, noHint)
    const skip = signedInOnly && !hint

    useEffect(() => {
        if (skip) return
        let alive = true
        API.getAppleMailProfile()
            .then((blob) => {
                profile.current = blob
                if (alive) setAvailable(true)
            })
            .catch((error) => {
                const status = statusOf(error)
                if (alive) setAvailable(!(status === 404 || status === 401 || status === 403))
            })
        return () => {
            alive = false
        }
    }, [skip])

    const download = useCallback(async () => {
        if (profile.current) {
            saveBlob(profile.current)
            return
        }
        setBusy(true)
        try {
            const blob = await API.getAppleMailProfile()
            profile.current = blob
            saveBlob(blob)
        } catch (error) {
            const status = statusOf(error)
            if (status === 404 || status === 401 || status === 403) setAvailable(false)
            toast({
                variant: "destructive",
                title: "Couldn't download the profile",
                description: status === 401 ? "Sign in again, then try once more." : "Try again in a moment.",
            })
        } finally {
            setBusy(false)
        }
    }, [toast])

    return { available: skip ? false : available, busy, download }
}

/** The download button and how to install the profile. */
export function AppleProfileDownload({
    busy,
    onDownload,
    className,
}: {
    busy: boolean
    onDownload: () => void
    className?: string
}) {
    return (
        <div className={cn("space-y-2", className)}>
            <Button type="button" variant="outline" size="sm" onClick={onDownload} disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : <Download />}
                Download profile for iPhone, iPad and Mac
            </Button>
            <p className="text-xs text-muted-foreground">
                iOS shows it as &ldquo;Unverified&rdquo; because it isn&apos;t signed; that&apos;s expected. On iPhone or iPad open{" "}
                <strong>Settings → Profile Downloaded → Install</strong>; on a Mac open the file, then install it in{" "}
                <strong>System Settings</strong>. Mail asks for your mailbox password once.
            </p>
        </div>
    )
}

/** For public pages (the IMAP/SMTP guide): only shown to someone signed in, and hidden on an API without the profile. */
export function AppleProfileForSignedIn({ className }: { className?: string }) {
    const { available, busy, download } = useAppleMailProfile({ signedInOnly: true })
    if (!available) return null
    return (
        <div className={cn("rounded-lg border border-neutral-200 p-3 dark:border-neutral-800", className)}>
            <p className="mb-2 text-sm text-neutral-600 dark:text-neutral-400">
                Signed in? Skip the steps: this profile sets up your own AirSend address in Apple Mail.
            </p>
            <AppleProfileDownload busy={busy} onDownload={() => void download()} />
        </div>
    )
}
