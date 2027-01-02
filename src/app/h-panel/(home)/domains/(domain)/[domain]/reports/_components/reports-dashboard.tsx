"use client"

import * as React from "react"
import moment from "moment"
import { AlertTriangle, BarChart3, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState, Panel, Stat, StatGrid } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { apiErrorMessage, httpStatusOf, type DnsDiagnosticsResult } from "@/lib/types/domain-tools"
import type { DmarcSummary, ReportDays, TlsSummary } from "@/lib/types/dmarc-reports"
import { cn } from "@/lib/utils"
import { rememberReportsSupported } from "../../_components.tsx/use-reports-supported"
import { StackedDailyChart } from "./daily-chart"
import { NoReportsYet, ReadinessSection, ReportingWarning } from "./readiness"
import { ReportersSection, ReportsListSection } from "./reports-list"
import { fmt, pct } from "./shared"
import { SourcesSection } from "./sources-table"
import { TlsReportsSection } from "./tls-reports"

const RANGES: ReportDays[] = [7, 30, 90]

type Load =
    | { kind: "loading" }
    | { kind: "unsupported" }
    | { kind: "error"; message: string }
    | { kind: "ready"; dmarc: DmarcSummary; tls: TlsSummary | null }

type View = "dmarc" | "tls"

function Segmented<T extends string | number>({
    value,
    options,
    onChange,
    label,
    disabled,
}: {
    value: T
    options: { value: T; label: string }[]
    onChange: (value: T) => void
    label: string
    disabled?: boolean
}) {
    return (
        <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-border/70 p-0.5">
            {options.map((o) => (
                <button
                    key={String(o.value)}
                    type="button"
                    role="radio"
                    aria-checked={value === o.value}
                    disabled={disabled}
                    onClick={() => onChange(o.value)}
                    className={cn(
                        "rounded px-2.5 py-1 text-xs transition-colors disabled:opacity-60",
                        value === o.value ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                >
                    {o.label}
                </button>
            ))}
        </div>
    )
}

/**
 * The Reports tab of a domain: the DMARC aggregate reports receivers sent to AirSend about it (totals, a bar per day,
 * sending sources, reporters, each report with its rows, and whether the policy can move on), and its TLS reports.
 * No report yet is an empty state with how to get them; an API without the endpoints (404) shows nothing to set up.
 */
export function ReportsDashboard({ domainId, diagnostics }: { domainId: string; diagnostics: DnsDiagnosticsResult | undefined }) {
    const [days, setDays] = React.useState<ReportDays>(30)
    const [view, setView] = React.useState<View>("dmarc")
    const [load, setLoad] = React.useState<Load>({ kind: "loading" })
    const [tick, setTick] = React.useState(0)
    // The request the shown answer is for: a newer one (range, Refresh) is loading while they differ
    const wanted = `${days}|${tick}`
    const [answered, setAnswered] = React.useState<string | null>(null)
    const refreshing = answered !== wanted

    React.useEffect(() => {
        let alive = true
        const key = `${days}|${tick}`
        Promise.all([
            API.adminGetDmarcSummary(domainId, days),
            // TLS reports are optional on their own: a failure there keeps the DMARC view
            API.adminGetTlsReportSummary(domainId, days).catch(() => null),
        ])
            .then(([dmarc, tls]) => {
                if (!alive) return
                rememberReportsSupported(true)
                setLoad({ kind: "ready", dmarc, tls })
            })
            .catch((error) => {
                if (!alive) return
                if (httpStatusOf(error) === 404) {
                    rememberReportsSupported(false)
                    setLoad({ kind: "unsupported" })
                    return
                }
                setLoad((prev) => (prev.kind === "ready" ? prev : { kind: "error", message: apiErrorMessage(error, "Could not load the reports") }))
            })
            .finally(() => alive && setAnswered(key))
        return () => {
            alive = false
        }
    }, [domainId, days, tick])

    if (load.kind === "unsupported") {
        return (
            <Panel>
                <EmptyState icon={BarChart3} title="Not available yet" description="DMARC and TLS reports aren't available on this server yet." />
            </Panel>
        )
    }
    if (load.kind === "error") {
        return (
            <Panel>
                <EmptyState
                    icon={AlertTriangle}
                    title="Could not load the reports"
                    description={load.message}
                    action={
                        <Button variant="outline" size="sm" onClick={() => setTick((n) => n + 1)}>
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Try again
                        </Button>
                    }
                />
            </Panel>
        )
    }
    if (load.kind === "loading") {
        return (
            <div className="space-y-5">
                <StatGrid>
                    {Array.from({ length: 4 }).map((_, i) => (
                        <Stat key={i} label=" " value="" loading />
                    ))}
                </StatGrid>
                <Skeleton className="h-80 w-full rounded-xl" />
            </div>
        )
    }

    const { dmarc, tls } = load
    const t = dmarc.totals
    const toolbar = (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
                {tls && (
                    <Segmented<View>
                        label="Report type"
                        value={view}
                        onChange={setView}
                        options={[
                            { value: "dmarc", label: "DMARC" },
                            { value: "tls", label: "TLS" },
                        ]}
                    />
                )}
                <span className="text-xs text-muted-foreground">
                    {dmarc.range.from} to {dmarc.range.to} (UTC) · kept {dmarc.retention_days} days
                </span>
            </div>
            <div className="flex items-center gap-2">
                {refreshing && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-label="Loading" />}
                <Segmented<ReportDays>
                    label="Range"
                    value={days}
                    onChange={setDays}
                    options={RANGES.map((d) => ({ value: d, label: `${d} days` }))}
                />
                <Button variant="outline" size="sm" onClick={() => setTick((n) => n + 1)} disabled={refreshing}>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                    Refresh
                </Button>
            </div>
        </div>
    )

    if (view === "tls" && tls) {
        return (
            <div className="space-y-5">
                {toolbar}
                <TlsReportsSection tls={tls} />
            </div>
        )
    }

    if (!dmarc.has_reports) {
        return (
            <div className="space-y-5">
                {toolbar}
                <NoReportsYet summary={dmarc} diagnostics={diagnostics} domainId={domainId} />
            </div>
        )
    }

    return (
        <div className="space-y-5">
            {toolbar}

            <ReportingWarning summary={dmarc} diagnostics={diagnostics} />

            <StatGrid>
                <Stat label="Messages" value={fmt(t.messages)} hint={`${fmt(t.reports)} reports from ${fmt(t.reporters)} ${t.reporters === 1 ? "receiver" : "receivers"}`} />
                <Stat
                    label="DMARC pass"
                    value={pct(t.pass_rate)}
                    hint={
                        <>
                            {fmt(t.dmarc_fail)} failed
                            {t.quarantined + t.rejected > 0 && <> · {fmt(t.quarantined)} quarantined, {fmt(t.rejected)} rejected</>}
                        </>
                    }
                />
                <Stat label="Aligned DKIM" value={pct(t.dkim_aligned_rate)} hint={`${fmt(t.dkim_aligned)} messages`} />
                <Stat label="Aligned SPF" value={pct(t.spf_aligned_rate)} hint={`${fmt(t.spf_aligned)} messages`} />
            </StatGrid>

            <StackedDailyChart
                title="Messages per day"
                description={
                    dmarc.policy ? (
                        <>
                            As reported by receivers, by the day each report begins. Published policy p={dmarc.policy.p ?? "?"}
                            {dmarc.policy.pct != null && dmarc.policy.pct !== 100 ? `, pct=${dmarc.policy.pct}` : ""}
                            {dmarc.policy.as_of ? ` (as of ${moment(dmarc.policy.as_of).fromNow()})` : ""}.
                        </>
                    ) : (
                        "As reported by receivers, by the day each report begins."
                    )
                }
                data={dmarc.series.map((d) => ({
                    date: d.date,
                    good: d.dmarc_pass,
                    bad: Math.max(0, d.messages - d.dmarc_pass),
                    extra: [
                        { label: "DKIM aligned", value: fmt(d.dkim_aligned) },
                        { label: "SPF aligned", value: fmt(d.spf_aligned) },
                    ],
                }))}
                goodLabel="Passed DMARC"
                badLabel="Failed DMARC"
                emptyTitle="No messages reported in this range"
            />

            {dmarc.readiness && <ReadinessSection readiness={dmarc.readiness} diagnostics={diagnostics} />}

            <SourcesSection top={dmarc.top_sources} failing={dmarc.failing_sources} />

            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
                <ReportsListSection domainId={domainId} days={days} />
                <ReportersSection reporters={dmarc.reporters} />
            </div>
        </div>
    )
}
