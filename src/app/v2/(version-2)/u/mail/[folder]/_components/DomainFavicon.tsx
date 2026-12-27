"use client"

import React, { useEffect, useState } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { senderDomain, senderLogo } from "@/lib/mail/sender-logo"
import { cn } from "@/lib/utils"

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
