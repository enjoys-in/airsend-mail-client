"use client"

import Link from "next/link"
import { cn } from "@/lib/utils"
import { useReportsSupported } from "./use-reports-supported"

type DomainTab = "overview" | "reports" | "logs"

/**
 * Quiet tab bar shared by the per-domain pages: the overview with the DNS records, the DMARC / TLS reports (shown once
 * the API answers for them; an older API's 404 hides the tab) and the logs.
 */
export function DomainTabs({ domainId, active }: { domainId: string; active: DomainTab }) {
    const reportsSupported = useReportsSupported(domainId)
    const tabs = [
        { key: "overview", title: "Overview", href: `/h-panel/domains/${domainId}` },
        { key: "reports", title: "Reports", href: `/h-panel/domains/${domainId}/reports` },
        { key: "logs", title: "Logs", href: `/h-panel/domains/${domainId}/logs` },
    ].filter((tab) => tab.key !== "reports" || reportsSupported === true || active === "reports")

    return (
        <nav aria-label="Domain sections" className="mb-6 flex gap-1 border-b border-border/70">
            {tabs.map((tab) => (
                <Link
                    key={tab.key}
                    href={tab.href}
                    aria-current={active === tab.key ? "page" : undefined}
                    className={cn(
                        "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
                        active === tab.key
                            ? "border-foreground font-medium text-foreground"
                            : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                >
                    {tab.title}
                </Link>
            ))}
        </nav>
    )
}
