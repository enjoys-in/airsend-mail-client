"use client"

import React, { useEffect, useState } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { senderDomain, senderLogo } from "@/lib/mail/sender-logo"
import { cn } from "@/lib/utils"

/** Generate a stable pastel color from a string */
export const getAvatarColor = (name: string) => {
    const colors = [
        "bg-blue-500/15 text-blue-600 dark:text-blue-400",
        "bg-violet-500/15 text-violet-600 dark:text-violet-400",
        "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
        "bg-amber-500/15 text-amber-600 dark:text-amber-400",
        "bg-rose-500/15 text-rose-600 dark:text-rose-400",
        "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
        "bg-orange-500/15 text-orange-600 dark:text-orange-400",
        "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
    ]
    let hash = 0
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
    return colors[Math.abs(hash) % colors.length]
}

interface DomainFaviconProps {
    /** The sender, as an address or "Name <address>". */
    email: string
    initials: string
    colorClass: string
}

/**
 * The favicon of the sender's domain, or its BIMI logo. Shows the initials until one is found, and when the domain
 * has neither.
 */
export const DomainFavicon = React.memo(({ email, initials, colorClass }: DomainFaviconProps) => {
    const domain = React.useMemo(() => senderDomain(email), [email])
    const [found, setFound] = useState<{ domain: string; logo: string | null } | null>(null)

    useEffect(() => {
        if (!domain) return
        let cancelled = false
        senderLogo(domain).then((logo) => {
            if (!cancelled) setFound({ domain, logo })
        })
        return () => {
            cancelled = true
        }
    }, [domain])

    const logo = found && found.domain === domain ? found.logo : null

    return (
        <Avatar className="h-9 w-9">
            {logo && (
                <AvatarImage
                    src={logo}
                    alt={domain ?? ""}
                    referrerPolicy="no-referrer"
                    className="object-contain p-1"
                />
            )}
            <AvatarFallback className={cn("text-xs font-semibold", colorClass)}>
                {initials}
            </AvatarFallback>
        </Avatar>
    )
})

DomainFavicon.displayName = "DomainFavicon"
