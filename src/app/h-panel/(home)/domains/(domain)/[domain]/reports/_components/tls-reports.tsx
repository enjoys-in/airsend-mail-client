"use client"

import moment from "moment"
import { Lock } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState, Pill, Section, Stat, StatGrid } from "@/components/h-panel/kit"
import type { TlsSummary } from "@/lib/types/dmarc-reports"
import { StackedDailyChart } from "./daily-chart"
import { fmt, pct, rangeLabel } from "./shared"

/** RFC 8460 result types, in words. */
const RESULT_TYPES: Record<string, string> = {
    "starttls-not-supported": "STARTTLS not offered",
    "certificate-host-mismatch": "Certificate doesn't match the host",
    "certificate-expired": "Certificate expired",
    "certificate-not-trusted": "Certificate not trusted",
    "validation-failure": "Validation failed",
    "tlsa-invalid": "TLSA record invalid",
    "dnssec-invalid": "DNSSEC invalid",
    "dane-required": "DANE required",
    "sts-policy-fetch-error": "MTA-STS policy couldn't be fetched",
    "sts-policy-invalid": "MTA-STS policy invalid",
    "sts-webpki-invalid": "MTA-STS HTTPS certificate invalid",
    unknown: "Unknown",
}
const resultLabel = (t: string) => RESULT_TYPES[t] ?? t

/**
 * TLS reports (RFC 8460) about mail sent to this domain: sessions that were encrypted, the ones that failed and why.
 * Failures are about AirSend's incoming servers, so the view is informational.
 */
export function TlsReportsSection({ tls }: { tls: TlsSummary }) {
    const t = tls.totals
    if (t.reports === 0) {
        return (
            <Section title="TLS reports" description="Whether mail sent to this domain arrived encrypted.">
                <EmptyState
                    icon={Lock}
                    title="No TLS reports in this range"
                    description={`Senders that support TLS reporting send a daily report to ${tls.address} once the _smtp._tls record of this domain is published (Mail services on the Overview tab).`}
                />
            </Section>
        )
    }
    const policyTypes = Object.entries(tls.policy_types).filter(([, n]) => n > 0)
    return (
        <div className="space-y-5">
            <StatGrid>
                <Stat label="Successful sessions" value={fmt(t.successful)} hint="Delivered over TLS" />
                <Stat label="Failed sessions" value={<span className={t.failed > 0 ? "text-red-600 dark:text-red-400" : undefined}>{fmt(t.failed)}</span>} hint={`${pct(t.failure_rate)} of ${fmt(t.sessions)}`} />
                <Stat label="TLS reports" value={fmt(t.reports)} hint={`From ${fmt(t.reporters)} ${t.reporters === 1 ? "sender" : "senders"}`} />
                <Stat
                    label="Policies reported"
                    value={
                        <span className="flex flex-wrap gap-1 pt-1">
                            {policyTypes.length === 0 ? <span className="text-base text-muted-foreground">—</span> : policyTypes.map(([k, n]) => <Pill key={k}>{`${k === "sts" ? "MTA-STS" : k === "tlsa" ? "DANE" : "No policy"} · ${n}`}</Pill>)}
                        </span>
                    }
                />
            </StatGrid>

            <StackedDailyChart
                title="TLS sessions per day"
                description="Connections to this domain's mail servers reported by senders: encrypted successfully, or failed."
                data={tls.series.map((d) => ({ date: d.date, good: d.successful, bad: d.failed }))}
                goodLabel="Successful"
                badLabel="Failed"
                emptyTitle="No sessions reported in this range"
            />

            <div className="grid gap-5 xl:grid-cols-2">
                <Section title="Failure types" description="Why TLS failed, as senders reported it." flush>
                    {tls.failure_types.length === 0 ? (
                        <EmptyState title="No failures" description="Every reported session was encrypted." />
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow className="hover:bg-transparent">
                                    <TableHead className="pl-5">Failure</TableHead>
                                    <TableHead className="text-right">Sessions</TableHead>
                                    <TableHead className="pr-5 text-right">Senders</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {tls.failure_types.map((f) => (
                                    <TableRow key={f.result_type}>
                                        <TableCell className="pl-5">
                                            <div className="text-sm">{resultLabel(f.result_type)}</div>
                                            <div className="font-mono text-[11px] text-muted-foreground">{f.result_type}</div>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">{fmt(f.sessions)}</TableCell>
                                        <TableCell className="pr-5 text-right tabular-nums">{fmt(f.reporters)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </Section>

                <Section title="Failing connections" description="Which sending server failed to reach which mail server." flush>
                    {tls.failing_mtas.length === 0 ? (
                        <EmptyState title="No failing connections" />
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="pl-5">Sender → MX</TableHead>
                                        <TableHead>Failure</TableHead>
                                        <TableHead className="text-right">Sessions</TableHead>
                                        <TableHead className="pr-5">Last seen</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {tls.failing_mtas.map((m, i) => (
                                        <TableRow key={`${m.sending_mta_ip}-${m.receiving_mx_hostname}-${m.result_type}-${i}`}>
                                            <TableCell className="pl-5 font-mono text-xs">
                                                {m.sending_mta_ip ?? "?"} → {m.receiving_mx_hostname ?? "?"}
                                            </TableCell>
                                            <TableCell className="text-xs">{resultLabel(m.result_type)}</TableCell>
                                            <TableCell className="text-right tabular-nums">{fmt(m.sessions)}</TableCell>
                                            <TableCell className="pr-5 text-xs text-muted-foreground">{m.last_seen ? moment(m.last_seen).fromNow() : "—"}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </Section>
            </div>

            {tls.reports.length > 0 && (
                <Section title="Recent TLS reports" description="The newest reports in the range." flush>
                    <ul className="divide-y divide-border/70">
                        {tls.reports.map((r) => (
                            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-xs">
                                <span className="min-w-0">
                                    <span className="text-sm">{r.org_name}</span>
                                    <span className="ml-2 text-muted-foreground">{rangeLabel(r.begin_at, r.end_at)}</span>
                                </span>
                                <span className="flex items-center gap-2 tabular-nums">
                                    <span className="text-emerald-700 dark:text-emerald-400">{fmt(r.successful)} ok</span>
                                    <span className={r.failed > 0 ? "text-red-700 dark:text-red-400" : "text-muted-foreground"}>{fmt(r.failed)} failed</span>
                                    {r.policy_types.map((p) => (
                                        <Pill key={p}>{p === "sts" ? "MTA-STS" : p === "tlsa" ? "DANE" : "No policy"}</Pill>
                                    ))}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Section>
            )}
        </div>
    )
}
