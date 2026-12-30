"use client"

import React from "react"
import { RiVerifiedBadgeFill } from "react-icons/ri"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { senderDomain } from "@/lib/mail/sender-logo"
import { cn } from "@/lib/utils"

interface VerifiedSenderTickProps {
    /** The sender, as an address or "Name <address>". */
    from: string
    className?: string
}

/**
 * The blue tick next to a sender whose mail passed DMARC when it arrived (isVerifiedSender): the mail really comes
 * from the domain in its From address. The caller decides when to show it.
 */
export function VerifiedSenderTick({ from, className }: VerifiedSenderTickProps) {
    const domain = senderDomain(from)
    const label = domain ? `Verified sender: this mail really comes from ${domain}` : "Verified sender"
    return (
        <TooltipProvider delayDuration={200}>
            <Tooltip>
                <TooltipTrigger asChild>
                    <span role="img" aria-label={label} className={cn("inline-flex shrink-0 items-center text-blue-500", className)}>
                        <RiVerifiedBadgeFill className="size-4" aria-hidden />
                    </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs">
                    {domain ? <>This mail really comes from <strong>{domain}</strong>: it passed the domain&apos;s DMARC check.</> : "This mail passed its domain's DMARC check."}
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    )
}
