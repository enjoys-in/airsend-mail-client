"use client"

import React from "react"
import { EmptyState, Panel, Pill, RowsSkeleton, type Tone } from "@/components/h-panel/kit"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useCachedApi } from "@/hooks/use-cached-api"
import type { DashboardFilter } from "./DashboardView"

interface DomainRow {
    domain: string
    is_active: boolean
    in_org: boolean
    accounts: number
    active_accounts: number
    storage_used: number
    storage_total: number
    sent: number
    received: number
    bounced: number
    failed: number
    /** Bounced ÷ sent, in percent; null when nothing was sent. */
    bounce_rate: number | null
}

const UNITS = ["B", "KB", "MB", "GB", "TB"]
function bytes(n: number): string {
    let v = Number(n) || 0
    let i = 0
    while (v >= 1024 && i < UNITS.length - 1) { v /= 1024; i++ }
    return `${v >= 10 || i === 0 ? Math.round(v) : v.toFixed(1)} ${UNITS[i]}`
}

/** Above 2% bounces hurts the sending reputation; above 5% is serious (Gmail / Yahoo sender guidelines). */
function bounceTone(rate: number | null): Tone {
    if (rate === null) return "neutral"
    if (rate > 5) return "red"
    if (rate > 2) return "amber"
    return "green"
}

/** One row per domain: mailboxes, storage, mail in the chosen window and the bounce rate. */
export default function DomainBreakdown({ filter }: { filter: DashboardFilter }) {
    const { data, error } = useCachedApi<DomainRow[]>(`/api/v1/admin/analytics/domains${filter.query({ range: filter.range })}`)
    // An API without this route yet: leave the section out
    if (!data) {
        if (error) return null
        return <Panel><RowsSkeleton rows={3} /></Panel>
    }
    return (
        <Panel>
            <div className="border-b border-border/70 px-5 py-4">
                <h2 className="text-sm font-medium">{filter.domain ? "Domain" : "By domain"}</h2>
                <p className="text-xs text-muted-foreground">Mailboxes and storage now; mail {filter.rangeLabel}. A bounce rate over 2% harms delivery.</p>
            </div>
            {data.length === 0 ? (
                <EmptyState title="No domains yet" description="Add a domain to see its numbers here." />
            ) : (
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Domain</TableHead>
                                <TableHead className="text-right">Mailboxes</TableHead>
                                <TableHead className="text-right">Storage</TableHead>
                                <TableHead className="text-right">Sent</TableHead>
                                <TableHead className="text-right">Received</TableHead>
                                <TableHead className="text-right">Bounced</TableHead>
                                <TableHead className="text-right">Failed</TableHead>
                                <TableHead className="text-right">Bounce rate</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.map((row) => {
                                const storagePct = row.storage_total > 0 ? Math.round((row.storage_used / row.storage_total) * 100) : 0
                                return (
                                    <TableRow key={row.domain}>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium">{row.domain}</span>
                                                {!row.is_active && <Pill tone="amber">Inactive</Pill>}
                                                {row.in_org && <Pill tone="blue">Organization</Pill>}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {row.active_accounts.toLocaleString()}
                                            <span className="text-muted-foreground"> / {row.accounts.toLocaleString()}</span>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums" title={`${storagePct}% of ${bytes(row.storage_total)}`}>
                                            {bytes(row.storage_used)}
                                            <span className="text-muted-foreground"> ({storagePct}%)</span>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">{row.sent.toLocaleString()}</TableCell>
                                        <TableCell className="text-right tabular-nums">{row.received.toLocaleString()}</TableCell>
                                        <TableCell className="text-right tabular-nums">{row.bounced.toLocaleString()}</TableCell>
                                        <TableCell className="text-right tabular-nums">{row.failed.toLocaleString()}</TableCell>
                                        <TableCell className="text-right">
                                            <Pill tone={bounceTone(row.bounce_rate)}>{row.bounce_rate === null ? "—" : `${row.bounce_rate}%`}</Pill>
                                        </TableCell>
                                    </TableRow>
                                )
                            })}
                        </TableBody>
                    </Table>
                </div>
            )}
        </Panel>
    )
}
