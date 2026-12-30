"use client"

import { useMemo } from "react"
import { useAppSelector } from "@/store/hooks"
import { resolveAssetUrl } from "@/lib/utils"

/**
 * The signed-in account's address and profile picture (Settings / the sidebar's user menu), for its own mail: a mail
 * from that address shows the picture instead of initials. No picture: `url` is undefined and nothing changes.
 */
export function useOwnAvatar(): { email: string; url: string | undefined } {
    const email = useAppSelector((s) => s.accounts.currAccount?.email) ?? ""
    const avatar = useAppSelector((s) => s.accounts.currAccount?.avatar_url)
    return useMemo(() => ({ email: email.trim().toLowerCase(), url: resolveAssetUrl(avatar) }), [email, avatar])
}
