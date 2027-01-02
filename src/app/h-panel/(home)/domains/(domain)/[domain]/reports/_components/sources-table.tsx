"use client"

import * as React from "react"
import moment from "moment"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState, Section } from "@/components/h-panel/kit"
import { cn } from "@/lib/utils"
import type { SourceRow } from "@/lib/types/dmarc-reports"
import { fmt, KindPill, RatePill } from "./shared"

type View = "top" | "failing"

/**
 * Who sends mail as the domain: the largest sources, or the ones with the most failing mail. A source that isn't
 * aligned is tinted (amber: a service not set up yet, red: nothing passes).
 */
export function SourcesSection({ top, failing }: { top: SourceRow[]; failing: SourceRow[] }) {
    const [view, setView] = React.useState<View>("top")
    const rows = view === "top" ? top : failing
    const toggle = (
        <div role="tablist" aria-label="Sources" className="inline-flex rounded-md border border-border/70 p-0.5">
            {(
                [
                    ["top", `Top sources (${top.length})`],
                    ["failing", `Failing (${failing.length})`],
                ] as const
            ).map(([key, label]) => (
                <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={view === key}
                    onClick={() => setView(key)}
                    className={cn(
                        "rounded px-2.5 py-1 text-xs transition-colors",
                        view === key ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                >
                    {label}
                </button>
            ))}
        </div>
    )

    return (
        <Section
            title="Sending sources"
            description="Servers that sent mail as this domain, by IP address, as the receivers reported them. Reverse DNS names the server when it has one."
            actions={toggle}
            flush
        >
            {rows.length === 0 ? (
                <EmptyState
                    title={view === "failing" ? "No failing sources" : "No sources in this range"}
                    description={view === "failing" ? "Every reported message passed DMARC in this range." : undefined}
                />
            ) : (
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="pl-5">Source</TableHead>
                                <TableHead className="text-right">Messages</TableHead>
                                <TableHead className="text-right">Pass / fail</TableHead>
                                <TableHead>DMARC</TableHead>
                                <TableHead className="text-right">DKIM / SPF aligned</TableHead>
                                <TableHead>Disposition</TableHead>
                                <TableHead>From</TableHead>
                                <TableHead className="pr-5">Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((s) => (
                                <TableRow
                                    key={s.source_ip}
                                    className={cn(
                                        s.kind === "failing" && "bg-red-500/[0.04] hover:bg-red-500/[0.07]",
                                        s.kind === "unaligned_service" && "bg-amber-500/[0.05] hover:bg-amber-500/[0.08]"
                                    )}
                                >
                                    <TableCell className="pl-5">
                                        <div className="font-mono text-xs">{s.source_ip}</div>
                                        <div className="max-w-[240px] truncate text-[11px] text-muted-foreground" title={s.ptr ?? undefined}>
                                            {s.ptr ?? "No reverse DNS"}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">{fmt(s.messages)}</TableCell>
                                    <TableCell className="text-right tabular-nums text-xs">
                                        <span className="text-emerald-700 dark:text-emerald-400">{fmt(s.dmarc_pass)}</span>
                                        <span className="text-muted-foreground"> / </span>
                                        <span className={cn(s.dmarc_fail > 0 ? "text-red-700 dark:text-red-400" : "text-muted-foreground")}>{fmt(s.dmarc_fail)}</span>
                                    </TableCell>
                                    <TableCell>
                                        <RatePill rate={s.pass_rate} />
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums text-xs text-muted-foreground">
                                        {fmt(s.dkim_aligned)} / {fmt(s.spf_aligned)}
                                    </TableCell>
                                    <TableCell className="text-xs">
                                        <Disposition row={s} />
                                    </TableCell>
                                    <TableCell className="text-xs">
                                        <div className="max-w-[200px] truncate" title={s.header_from.join(", ")}>
                                            {s.header_from.join(", ") || "—"}
                                        </div>
                                        {s.envelope_from.length > 0 && (
                                            <div className="max-w-[200px] truncate text-[11px] text-muted-foreground" title={s.envelope_from.join(", ")}>
                                                Envelope: {s.envelope_from.join(", ")}
                                            </div>
                                        )}
                                    </TableCell>
                                    <TableCell className="pr-5">
                                        <KindPill kind={s.kind} />
                                        {s.last_seen && <div className="mt-0.5 text-[11px] text-muted-foreground">{moment(s.last_seen).fromNow()}</div>}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            )}
        </Section>
    )
}

/** What the receivers did with the mail: delivered, quarantined (spam) or rejected. */
function Disposition({ row }: { row: SourceRow }) {
    const delivered = Math.max(0, row.messages - row.quarantined - row.rejected)
    if (!row.quarantined && !row.rejected) return <span className="text-muted-foreground">Delivered</span>
    return (
        <div className="space-y-0.5">
            {delivered > 0 && <div className="text-muted-foreground">{fmt(delivered)} delivered</div>}
            {row.quarantined > 0 && <div className="text-amber-700 dark:text-amber-400">{fmt(row.quarantined)} quarantined</div>}
            {row.rejected > 0 && <div className="text-red-700 dark:text-red-400">{fmt(row.rejected)} rejected</div>}
        </div>
    )
}
