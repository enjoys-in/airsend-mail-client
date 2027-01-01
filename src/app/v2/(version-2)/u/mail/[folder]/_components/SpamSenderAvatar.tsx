"use client"

import React from "react"
import { OctagonAlert } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * The avatar of mail in Spam: a neutral circle with a warning sign, in place of the sender's logo, BIMI or initials.
 * Nothing is loaded from the sender's side.
 */
export function SpamSenderAvatar({ className, label = "Spam" }: { className?: string; label?: string }) {
    return (
        <span
            role="img"
            aria-label={label}
            title={label}
            className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-inset ring-border",
                className,
            )}
        >
            <OctagonAlert className="h-[55%] w-[55%]" strokeWidth={2} aria-hidden />
        </span>
    )
}
