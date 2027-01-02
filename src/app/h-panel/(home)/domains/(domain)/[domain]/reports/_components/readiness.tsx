"use client"

import Link from "next/link"
import { AlertTriangle, CheckCircle2, CircleDashed, ExternalLink, Info, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState, Pill, Section } from "@/components/h-panel/kit"
import { cn } from "@/lib/utils"
import type { DmarcReadiness, DmarcSummary } from "@/lib/types/dmarc-reports"
import type { DmarcStage, DnsDiagnosticsResult } from "@/lib/types/domain-tools"
import { CopyValue } from "../../_components.tsx/mail-service-records"
import { DmarcStages, dmarcStagesOf } from "../../_components.tsx/dns-diagnostics"
import { fmt, pct, POLICY_LABEL } from "./shared"

/** The DMARC record to publish so reports come to AirSend, from the domain's own diagnostics when they carry one. */
function suggestedRecord(diagnostics: DnsDiagnosticsResult | undefined): string | null {
    const codes = ["dmarc_rua_not_airsend", "dmarc_no_rua", "dmarc_missing"]
    for (const code of codes) {
        const fix = diagnostics?.diagnostics?.find((d) => d.code === code && d.fix)?.fix
        if (fix) return fix
    }
    return null
}

function RecordLine({ value, label }: { value: string; label: string }) {
    return (
        <div className="flex items-start gap-1">
            <code className="min-w-0 flex-1 break-all whitespace-pre-wrap rounded bg-muted/60 px-2 py-1 font-mono text-xs">{value}</code>
            <CopyValue value={value} label={label} />
        </div>
    )
}

/** Where the DMARC record's reports go, and what to change when they don't come to AirSend. */
function ReportingStatus({ summary, diagnostics }: { summary: DmarcSummary; diagnostics: DnsDiagnosticsResult | undefined }) {
    const { reporting } = summary
    const suggestion = suggestedRecord(diagnostics)
    if (reporting.includes_address === true) {
        return (
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>
                    Your DMARC record sends aggregate reports to <span className="font-mono text-foreground">{reporting.address}</span>.
                </span>
            </p>
        )
    }
    return (
        <div className="space-y-2 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2.5">
            <p className="flex items-start gap-2 text-xs text-foreground">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                    {reporting.includes_address === null
                        ? "Couldn't look up the DMARC record just now."
                        : reporting.record
                          ? <>Your DMARC record doesn&apos;t send reports to AirSend. Add <span className="font-mono">rua=mailto:{reporting.address}</span> (your own addresses can stay after it).</>
                          : <>This domain has no DMARC record. Publish one with <span className="font-mono">rua=mailto:{reporting.address}</span>.</>}
                </span>
            </p>
            {reporting.record && (
                <div className="space-y-0.5 pl-5">
                    <p className="text-[11px] font-medium text-muted-foreground">Now (_dmarc.{summary.domain})</p>
                    <code className="block break-all rounded bg-background/70 px-2 py-1 font-mono text-xs">{reporting.record}</code>
                </div>
            )}
            {suggestion && (
                <div className="space-y-0.5 pl-5">
                    <p className="text-[11px] font-medium text-muted-foreground">Publish instead</p>
                    <RecordLine value={suggestion} label="DMARC record" />
                </div>
            )}
        </div>
    )
}

/** No report stored yet: how to get them. */
export function NoReportsYet({
    summary,
    diagnostics,
    domainId,
}: {
    summary: DmarcSummary
    diagnostics: DnsDiagnosticsResult | undefined
    domainId: string
}) {
    const address = summary.reporting.address
    return (
        <Section title="DMARC reports" description="Who sends mail as this domain, and how much of it passes DMARC.">
            <EmptyState
                icon={Mail}
                title="No reports yet"
                description={`Receivers such as Google, Microsoft and Yahoo send a report a day once your DMARC record has rua=mailto:${address}. The first ones usually arrive within a day.`}
                className="pb-6"
            />
            <div className="mx-auto max-w-2xl space-y-3">
                <ReportingStatus summary={summary} diagnostics={diagnostics} />
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <Button asChild variant="outline" size="sm">
                        <Link href={`/h-panel/domains/${domainId}`}>DNS records of this domain</Link>
                    </Button>
                    <Button asChild variant="ghost" size="sm">
                        <Link href="/docs/dns-records#dmarc" target="_blank" rel="noopener">
                            DMARC guide
                            <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                        </Link>
                    </Button>
                </div>
            </div>
        </Section>
    )
}

/** Reports exist, but the record no longer sends them to AirSend (or the lookup failed): a short warning. */
export function ReportingWarning({ summary, diagnostics }: { summary: DmarcSummary; diagnostics: DnsDiagnosticsResult | undefined }) {
    if (summary.reporting.includes_address === true) return null
    return <ReportingStatus summary={summary} diagnostics={diagnostics} />
}

function Meter({ label, value, target, ok }: { label: string; value: string; target: string; ok: boolean }) {
    return (
        <div className="rounded-md border border-border/70 px-3 py-2">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                {ok ? <CheckCircle2 className="h-3 w-3 text-emerald-600" /> : <CircleDashed className="h-3 w-3" />}
                {label}
            </div>
            <div className="mt-0.5 text-sm font-medium tabular-nums">
                {value} <span className="text-xs font-normal text-muted-foreground">/ {target}</span>
            </div>
        </div>
    )
}

/**
 * Is it safe to move the policy on (none → quarantine → reject)? Always over the last 14 days. Ready: the next record
 * of the staged plan to publish, with a copy button. Not ready: what blocks it, and the sources worth a look. The staged
 * plan of the domain's DNS diagnostics sits under it (same values).
 */
export function ReadinessSection({ readiness, diagnostics }: { readiness: DmarcReadiness; diagnostics: DnsDiagnosticsResult | undefined }) {
    const stages: DmarcStage[] | null = dmarcStagesOf(diagnostics?.diagnostics ?? [])
    const t = readiness.thresholds
    const atEnd = !readiness.next_policy
    const tone = atEnd ? "green" : readiness.ready ? "green" : "amber"
    return (
        <Section
            title="Policy readiness"
            description={`Whether it is safe to tighten the DMARC policy, judged on the last ${readiness.window_days} days of reports.`}
            actions={
                <Pill tone={tone}>
                    {atEnd ? "At the last step" : readiness.ready ? `Ready for ${POLICY_LABEL[readiness.next_policy!]?.toLowerCase() ?? readiness.next_policy}` : "Not ready yet"}
                </Pill>
            }
        >
            <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Policy now</span>
                    <Pill>{readiness.current_policy ? POLICY_LABEL[readiness.current_policy] ?? readiness.current_policy : "None published"}</Pill>
                    {readiness.next_policy && (
                        <>
                            <span className="text-muted-foreground">→ next</span>
                            <Pill tone="blue">{POLICY_LABEL[readiness.next_policy] ?? readiness.next_policy}</Pill>
                        </>
                    )}
                </div>

                <div className="grid gap-2 sm:grid-cols-3">
                    <Meter label="Passing DMARC" value={pct(readiness.pass_rate)} target={`${t.pass_rate}%`} ok={(readiness.pass_rate ?? 0) >= t.pass_rate} />
                    <Meter label="Messages" value={fmt(readiness.messages)} target={fmt(t.min_messages)} ok={readiness.messages >= t.min_messages} />
                    <Meter label="Days with reports" value={String(readiness.days_with_reports)} target={String(t.min_days)} ok={readiness.days_with_reports >= t.min_days} />
                </div>

                <p className="text-sm">{readiness.message}</p>

                {readiness.ready && readiness.next_record ? (
                    <div className="space-y-1 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2.5">
                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Publish this as the TXT record of _dmarc</p>
                        <RecordLine value={readiness.next_record} label="next DMARC record" />
                        <p className="text-[11px] text-muted-foreground">Replace the current _dmarc record (one DMARC record only), then keep watching this page.</p>
                    </div>
                ) : (
                    readiness.blockers.length > 0 && (
                        <ul className="space-y-1.5">
                            {readiness.blockers.map((b) => (
                                <li key={b.code} className="flex items-start gap-2 text-xs">
                                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                                    <span>{b.message}</span>
                                </li>
                            ))}
                        </ul>
                    )
                )}

                {!readiness.ready && readiness.next_record && (
                    <details className="text-xs">
                        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">The record to publish once ready</summary>
                        <div className="mt-1.5">
                            <RecordLine value={readiness.next_record} label="next DMARC record" />
                        </div>
                    </details>
                )}

                {readiness.sources_to_review.length > 0 && (
                    <div className="space-y-1.5">
                        <p className="text-xs font-medium">Sources to review</p>
                        <ul className="divide-y divide-border/70 rounded-lg border border-border/70">
                            {readiness.sources_to_review.map((s) => (
                                <li key={s.source_ip} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                                    <span className="font-mono">{s.source_ip}</span>
                                    <span className="text-muted-foreground">{s.header_from.join(", ")}</span>
                                    <span className={cn("tabular-nums", s.kind === "unaligned_service" ? "text-amber-700 dark:text-amber-400" : "text-red-700 dark:text-red-400")}>
                                        {fmt(s.dmarc_fail)} of {fmt(s.messages)} failing ·{" "}
                                        {s.kind === "unaligned_service" ? "a service to set up (blocks)" : "failing (check, doesn't block)"}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {stages && <DmarcStages steps={stages} />}
            </div>
        </Section>
    )
}
