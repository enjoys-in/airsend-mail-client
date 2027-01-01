"use client"

import React, { useCallback } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader } from "@/components/h-panel/kit"
import { useCachedApi } from "@/hooks/use-cached-api"
import AccountStatistics from "./AccountStatistics"
import MailStatistics from "./MailStatistics"
import ChartsComponent from "./ChartsComponent"
import DomainBreakdown from "./DomainBreakdown"

/** The page title, with the filters (when given) on the same row as the title. */
export function DashboardHeader({ actions }: { actions?: React.ReactNode }) {
    return (
        <PageHeader
            title="Dashboard"
            description="Accounts, domains and mail traffic across everything you manage, or one domain."
            actions={actions}
        />
    )
}

/** The windows the API knows (Metrics.controller chartWindow / the mail statistics ranges). */
export const DASHBOARD_RANGES = [
    { value: "today", label: "Today" },
    { value: "week", label: "Last 7 days" },
    { value: "month", label: "This month" },
    { value: "threeMonths", label: "Last 3 months" },
    { value: "year", label: "Last 12 months" },
] as const
export type DashboardRange = (typeof DASHBOARD_RANGES)[number]["value"]

export interface DashboardFilter {
    /** null: every domain. */
    domain: string | null
    range: DashboardRange
    /** "?domain=…&range=…" for the API (with a leading "?"), "" when nothing is chosen. */
    query: (extra?: Record<string, string>) => string
    rangeLabel: string
}

const ALL = "__all__"

/**
 * The dashboard with its filters: a domain (default all) and a time range (default this month), kept in the URL
 * (?domain=&range=) so a reload or a shared link shows the same numbers.
 */
export default function DashboardView() {
    const router = useRouter()
    const pathname = usePathname()
    const params = useSearchParams()
    const { data: domains } = useCachedApi<Array<{ domain_name: string }>>("/api/v1/admin/domains")

    const names = (domains ?? []).map((d) => d.domain_name).filter(Boolean).sort()
    const requested = params.get("domain")?.toLowerCase() || null
    // A domain that is not (or no longer) the admin's falls back to all, instead of an error on every card
    const domain = requested && (!domains || names.includes(requested)) ? requested : null
    const rangeParam = params.get("range")
    const range: DashboardRange = DASHBOARD_RANGES.some((r) => r.value === rangeParam) ? (rangeParam as DashboardRange) : "month"

    const set = useCallback((key: "domain" | "range", value: string | null) => {
        const next = new URLSearchParams(params.toString())
        if (value) next.set(key, value)
        else next.delete(key)
        const qs = next.toString()
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    }, [params, pathname, router])

    const filter: DashboardFilter = {
        domain,
        range,
        rangeLabel: DASHBOARD_RANGES.find((r) => r.value === range)!.label.toLowerCase(),
        query: (extra = {}) => {
            const q = new URLSearchParams({ ...(domain ? { domain } : {}), ...extra })
            const s = q.toString()
            return s ? `?${s}` : ""
        },
    }

    return (
        <div className="space-y-4">
            <DashboardHeader actions={<>
                <Select value={domain ?? ALL} onValueChange={(v) => set("domain", v === ALL ? null : v)}>
                    <SelectTrigger className="h-9 w-full sm:w-60" aria-label="Domain">
                        <SelectValue placeholder="All domains" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={ALL}>All domains</SelectItem>
                        {names.map((name) => (
                            <SelectItem key={name} value={name}>{name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Select value={range} onValueChange={(v) => set("range", v === "month" ? null : v)}>
                    <SelectTrigger className="h-9 w-full sm:w-44" aria-label="Time range">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {DASHBOARD_RANGES.map((r) => (
                            <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </>} />
            {/* Accounts and domains are counts of now: the domain filter applies, the range does not */}
            <AccountStatistics filter={filter} />
            <MailStatistics filter={filter} />
            <ChartsComponent filter={filter} />
            <DomainBreakdown filter={filter} />
        </div>
    )
}
