"use client"

import * as React from "react"
import { AlertCircle, AlertTriangle, Check, Info } from "lucide-react"
import { cn } from "@/lib/utils"
import { Pill, type Tone } from "@/components/h-panel/kit"
import type { DiagnosticSeverity, DmarcStage, DnsDiagnostic, DnsDiagnosticsResult } from "@/lib/types/domain-tools"
import { CopyValue } from "./mail-service-records"

const SEVERITY: Record<DiagnosticSeverity, { label: string; tone: Tone; box: string; text: string; icon: typeof AlertCircle }> = {
    error: {
        label: "Problem",
        tone: "red",
        box: "border-red-500/25 bg-red-500/5",
        text: "text-red-700 dark:text-red-400",
        icon: AlertCircle,
    },
    warning: {
        label: "Warning",
        tone: "amber",
        box: "border-amber-500/25 bg-amber-500/5",
        text: "text-amber-700 dark:text-amber-400",
        icon: AlertTriangle,
    },
    info: {
        label: "Tip",
        tone: "blue",
        box: "border-blue-500/20 bg-blue-500/5",
        text: "text-blue-700 dark:text-blue-400",
        icon: Info,
    },
}

const severityOf = (value: string): DiagnosticSeverity => (value === "error" || value === "warning" ? value : "info")

/** The diagnostics of one record (or of none: PROXY and the rest), in the API's order. */
export function diagnosticsFor(result: DnsDiagnosticsResult | undefined, record: string): DnsDiagnostic[] {
    return (result?.diagnostics ?? []).filter((d) => d.record === record)
}

/** The DMARC plan of the diagnostics, when one of them carries it. */
export function dmarcStagesOf(diagnostics: DnsDiagnostic[]): DmarcStage[] | null {
    const steps = diagnostics.find((d) => Array.isArray(d.steps) && d.steps.length > 0)?.steps
    return steps ?? null
}

/** Pills for the DNS card header: how many problems and warnings the diagnostics found. */
export function DiagnosticsSummary({ result }: { result: DnsDiagnosticsResult | undefined }) {
    if (!result?.summary) return null
    const { errors, warnings } = result.summary
    if (!errors && !warnings) return (result.diagnostics?.length ?? 0) === 0 && (result.lookup_errors?.length ?? 0) === 0 ? <Pill tone="green">No problems found</Pill> : null
    return (
        <>
            {errors > 0 && <Pill tone="red">{errors === 1 ? "1 problem" : `${errors} problems`}</Pill>}
            {warnings > 0 && <Pill tone="amber">{warnings === 1 ? "1 warning" : `${warnings} warnings`}</Pill>}
        </>
    )
}

/** What the API found about a record and how to fix it: severity, sentence, and the value to publish (copyable). */
export function DiagnosticList({ diagnostics }: { diagnostics: DnsDiagnostic[] }) {
    if (diagnostics.length === 0) return null
    return (
        <ul className="space-y-2">
            {diagnostics.map((d, i) => {
                const meta = SEVERITY[severityOf(d.severity)]
                const Icon = meta.icon
                return (
                    <li key={`${d.code}-${i}`} className={cn("rounded-lg border px-3 py-2", meta.box)}>
                        <div className="flex items-start gap-2">
                            <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", meta.text)} aria-label={meta.label} />
                            <div className="min-w-0 flex-1 space-y-1">
                                <p className="text-xs text-foreground">{d.message}</p>
                                {d.name && <p className="break-all font-mono text-[11px] text-muted-foreground">{d.name}</p>}
                                {d.fix && (
                                    <div className="space-y-0.5">
                                        <p className="text-[11px] font-medium text-muted-foreground">Suggested value</p>
                                        <div className="flex items-start gap-1">
                                            <code className="min-w-0 flex-1 break-all whitespace-pre-wrap rounded bg-background/70 px-2 py-1 font-mono text-xs">{d.fix}</code>
                                            <CopyValue value={d.fix} label="suggested value" />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </li>
                )
            })}
        </ul>
    )
}

const POLICY_LABEL: Record<DmarcStage["policy"], string> = { none: "Monitor (p=none)", quarantine: "Quarantine", reject: "Reject" }

/**
 * The staged DMARC plan as a small stepper: none → quarantine → reject, the current step marked, the value of each
 * step to copy, and what to watch before moving on.
 */
export function DmarcStages({ steps }: { steps: DmarcStage[] }) {
    const currentIndex = steps.findIndex((s) => s.current)
    const focus = currentIndex >= 0 ? steps[currentIndex] : steps[0]
    const next = currentIndex >= 0 ? steps[currentIndex + 1] : undefined
    return (
        <div className="rounded-lg border border-border/70 p-3">
            <p className="text-xs font-medium">DMARC rollout, in stages</p>
            <ol className="mt-2 grid gap-2 sm:grid-cols-3">
                {steps.map((step, i) => {
                    const done = currentIndex >= 0 && i < currentIndex
                    const current = i === currentIndex
                    return (
                        <li
                            key={step.policy}
                            aria-current={current ? "step" : undefined}
                            className={cn("min-w-0 rounded-md border p-2.5", current ? "border-foreground/40 bg-muted/40" : "border-border/70")}
                        >
                            <div className="flex items-center gap-2">
                                <span
                                    className={cn(
                                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-medium",
                                        done ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : current ? "bg-foreground text-background" : "bg-muted text-muted-foreground"
                                    )}
                                >
                                    {done ? <Check className="h-3 w-3" /> : i + 1}
                                </span>
                                <span className="text-xs font-medium">{POLICY_LABEL[step.policy] ?? step.policy}</span>
                                {current && <Pill tone="blue">Now</Pill>}
                            </div>
                            <p className="mt-1 text-[11px] text-muted-foreground">{step.duration}</p>
                            <div className="mt-1.5 flex items-start gap-1">
                                <code className="min-w-0 flex-1 break-all font-mono text-[11px]">{step.value}</code>
                                <CopyValue value={step.value} label={`${step.policy} DMARC value`} />
                            </div>
                        </li>
                    )
                })}
            </ol>
            {focus && (
                <p className="mt-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{currentIndex >= 0 ? (next ? "Before moving on: " : "Keep doing: ") : "Start here: "}</span>
                    {focus.watch}
                    {next && <> Then publish the {POLICY_LABEL[next.policy].toLowerCase()} value ({next.duration}).</>}
                </p>
            )}
        </div>
    )
}

/** Diagnostics that belong to no row of the records table (Cloudflare proxy and such), and the lookups that failed. */
export function OtherDiagnostics({ result, shownRecords }: { result: DnsDiagnosticsResult | undefined; shownRecords: Set<string> }) {
    if (!result) return null
    const rest = (result.diagnostics ?? []).filter((d) => !shownRecords.has(d.record))
    const lookupErrors = result.lookup_errors ?? []
    if (rest.length === 0 && lookupErrors.length === 0) return null
    const stages = dmarcStagesOf(rest)
    return (
        <div className="space-y-3 border-t border-border/70 px-5 py-4">
            {rest.length > 0 && <DiagnosticList diagnostics={rest} />}
            {stages && <DmarcStages steps={stages} />}
            {lookupErrors.length > 0 && (
                <p className="text-xs text-muted-foreground">
                    Couldn&apos;t check everything just now ({lookupErrors.join("; ")}). Those records aren&apos;t judged; check again in a minute.
                </p>
            )}
        </div>
    )
}
