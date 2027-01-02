"use client"

import { Pill, type Tone } from "@/components/h-panel/kit"
import type { SourceKind } from "@/lib/types/dmarc-reports"

/** Whole numbers with thousands separators. */
export const fmt = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : "0")

/** A rate the API gives in percent (1 decimal) or null when there were no messages. */
export const pct = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? `${n}%` : "—")

/** Percent of a part, 1 decimal, for numbers the API doesn't rate itself. */
export const rateOf = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : null)

/** A `YYYY-MM-DD` day from the API (UTC day) shown as that calendar day. */
export const dayOf = (value: string) => new Date(`${value}T00:00:00`)
export const shortDay = (value: string) => dayOf(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })
export const longDay = (value: string) => dayOf(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

/** A report's range (ISO timestamps), e.g. "Jan 2" or "Jan 2 – Jan 3". */
export function rangeLabel(begin: string, end: string) {
    const b = new Date(begin)
    const e = new Date(end)
    const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", timeZone: "UTC" }
    const bs = b.toLocaleDateString("en-US", opts)
    const es = e.toLocaleDateString("en-US", opts)
    return bs === es ? bs : `${bs} – ${es}`
}

export const KIND: Record<SourceKind, { label: string; tone: Tone; explain: string }> = {
    aligned: { label: "Passes", tone: "green", explain: "Passes DMARC." },
    unaligned_service: {
        label: "Service not set up",
        tone: "amber",
        explain: "SPF or DKIM passes, but for another domain: a real service (newsletter, CRM, billing) not set up for this domain yet.",
    },
    failing: { label: "Failing", tone: "red", explain: "Nothing passes: spoofing, or mail forwarded by another server." },
}

export function KindPill({ kind }: { kind: SourceKind | string }) {
    const meta = KIND[kind as SourceKind] ?? KIND.failing
    return (
        <span title={meta.explain}>
            <Pill tone={meta.tone}>{meta.label}</Pill>
        </span>
    )
}

/** Pass-rate pill: green from 98 % (the readiness threshold), amber from 90 %, red below. */
export function RatePill({ rate, threshold = 98 }: { rate: number | null; threshold?: number }) {
    if (rate === null) return <span className="text-muted-foreground">—</span>
    const tone: Tone = rate >= threshold ? "green" : rate >= 90 ? "amber" : "red"
    return <Pill tone={tone}>{pct(rate)}</Pill>
}

export const POLICY_LABEL: Record<string, string> = { none: "Monitor (p=none)", quarantine: "Quarantine", reject: "Reject" }
