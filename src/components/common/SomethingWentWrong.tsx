"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, ArrowLeft, Check, Copy, Home, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Panel, Pill } from "@/components/h-panel/kit"
import { cn } from "@/lib/utils"

export interface SomethingWentWrongProps {
    title?: string
    description?: string
    /** Optional server/request error message to show in a compact diagnostic block. */
    errorMessage?: string
    /** Optional custom retry callback; falls back to `router.refresh()`. */
    onRetry?: () => void | Promise<void>
    backHref?: string
    backLabel?: string
    className?: string
}

export function SomethingWentWrong({
    title = "Something went wrong",
    description = "We couldn't load this view right now. This is usually temporary — try refreshing the page or head back to your dashboard.",
    errorMessage,
    onRetry,
    backHref,
    backLabel = "Go back",
    className,
}: SomethingWentWrongProps) {
    const router = useRouter()
    const [retrying, setRetrying] = React.useState(false)
    const [copied, setCopied] = React.useState(false)

    const handleRetry = async () => {
        setRetrying(true)
        try {
            if (onRetry) {
                await onRetry()
            } else {
                router.refresh()
            }
        } finally {
            setTimeout(() => setRetrying(false), 450)
        }
    }

    const handleBack = () => {
        if (backHref) {
            router.push(backHref)
            return
        }
        router.back()
    }

    const handleCopyError = async () => {
        if (!errorMessage) return
        try {
            await navigator.clipboard.writeText(errorMessage)
            setCopied(true)
            setTimeout(() => setCopied(false), 1800)
        } catch {
            // Ignore clipboard errors in non-secure contexts
        }
    }

    return (
        <div className={cn("flex min-h-[calc(100svh-8rem)] w-full items-center justify-center px-4 py-10", className)}>
            <Panel className="w-full max-w-lg overflow-hidden">
                <div className="border-b border-border/70 px-6 py-5">
                    <div className="flex items-start gap-3.5">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400">
                            <AlertTriangle className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <Pill tone="red">Request Error</Pill>
                            </div>
                            <h1 className="text-lg font-medium tracking-tight text-foreground sm:text-xl">
                                {title}
                            </h1>
                            <p className="text-sm leading-relaxed text-muted-foreground">
                                {description}
                            </p>
                        </div>
                    </div>
                </div>

                {errorMessage && (
                    <div className="border-b border-border/70 bg-muted/30 px-6 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                                Error details
                            </span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                                onClick={handleCopyError}
                            >
                                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                                {copied ? "Copied" : "Copy"}
                            </Button>
                        </div>
                        <p className="mt-1.5 break-words rounded-md border border-border/60 bg-background/80 px-3 py-2 font-mono text-xs text-muted-foreground">
                            {errorMessage}
                        </p>
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            onClick={handleRetry}
                            disabled={retrying}
                            className="gap-1.5"
                        >
                            <RefreshCw className={cn("h-3.5 w-3.5", retrying && "animate-spin")} />
                            {retrying ? "Refreshing..." : "Try again"}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleBack}
                            className="gap-1.5"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            {backLabel}
                        </Button>
                    </div>

                    <Button asChild variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
                        <Link href="/h-panel/dashboard">
                            <Home className="h-3.5 w-3.5" />
                            Dashboard
                        </Link>
                    </Button>
                </div>
            </Panel>
        </div>
    )
}
