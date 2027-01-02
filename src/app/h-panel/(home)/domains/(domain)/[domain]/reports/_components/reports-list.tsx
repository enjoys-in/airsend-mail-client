"use client"

import * as React from "react"
import moment from "moment"
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { EmptyState, Pill, RowsSkeleton, Section } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { apiErrorMessage } from "@/lib/types/domain-tools"
import { cn } from "@/lib/utils"
import type { DmarcReportDetail, DmarcReportItem, DmarcReportList, DmarcReporter } from "@/lib/types/dmarc-reports"
import { fmt, rangeLabel, RatePill } from "./shared"

const LIMIT = 25

type Load = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: DmarcReportList }

/** The reports receivers sent, newest range first, 25 a page; a row opens its records in a drawer. */
export function ReportsListSection({ domainId, days }: { domainId: string; days: number }) {
    const [page, setPage] = React.useState(1)
    const [load, setLoad] = React.useState<Load>({ kind: "loading" })
    const [open, setOpen] = React.useState<DmarcReportItem | null>(null)
    const [reloadTick, setReloadTick] = React.useState(0)

    // A new range starts again at the first page
    const [prevDays, setPrevDays] = React.useState(days)
    if (prevDays !== days) {
        setPrevDays(days)
        setPage(1)
    }

    React.useEffect(() => {
        let alive = true
        API.adminGetDmarcReports(domainId, { days, page, limit: LIMIT })
            .then((data) => alive && setLoad({ kind: "ready", data }))
            .catch((error) => alive && setLoad({ kind: "error", message: apiErrorMessage(error, "Could not load the reports") }))
        return () => {
            alive = false
        }
    }, [domainId, days, page, reloadTick])

    const data = load.kind === "ready" ? load.data : null
    const pages = data ? Math.max(1, Math.ceil(data.total / (data.limit || LIMIT))) : 1

    return (
        <Section
            title="Reports"
            description="Each aggregate report a receiver sent about this domain. Open one to see its rows."
            actions={data && data.total > 0 ? <span className="text-xs text-muted-foreground">{fmt(data.total)} in this range</span> : undefined}
            flush
        >
            {load.kind === "loading" ? (
                <RowsSkeleton rows={4} />
            ) : load.kind === "error" ? (
                <EmptyState
                    icon={AlertTriangle}
                    title="Could not load the reports"
                    description={load.message}
                    action={
                        <Button variant="outline" size="sm" onClick={() => setReloadTick((n) => n + 1)}>
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Try again
                        </Button>
                    }
                />
            ) : load.data.items.length === 0 ? (
                <EmptyState title="No reports in this range" />
            ) : (
                <>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="hover:bg-transparent">
                                    <TableHead className="pl-5">Reporter</TableHead>
                                    <TableHead>Period</TableHead>
                                    <TableHead className="text-right">Messages</TableHead>
                                    <TableHead>DMARC</TableHead>
                                    <TableHead>Policy</TableHead>
                                    <TableHead className="text-right">Rows</TableHead>
                                    <TableHead className="pr-5">Received</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {load.data.items.map((r) => (
                                    <TableRow
                                        key={r.id}
                                        tabIndex={0}
                                        role="button"
                                        aria-label={`Open the report from ${r.org_name}`}
                                        className="cursor-pointer"
                                        onClick={() => setOpen(r)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                                e.preventDefault()
                                                setOpen(r)
                                            }
                                        }}
                                    >
                                        <TableCell className="pl-5">
                                            <div className="text-sm">{r.org_name}</div>
                                            <div className="max-w-[240px] truncate text-[11px] text-muted-foreground">{r.reporter_email ?? r.report_id}</div>
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap text-xs">{rangeLabel(r.begin_at, r.end_at)}</TableCell>
                                        <TableCell className="text-right tabular-nums">{fmt(r.messages)}</TableCell>
                                        <TableCell>
                                            <RatePill rate={r.pass_rate} />
                                        </TableCell>
                                        <TableCell className="font-mono text-[11px]">{r.policy?.p ? `p=${r.policy.p}` : "—"}</TableCell>
                                        <TableCell className="text-right tabular-nums text-xs">
                                            {fmt(r.records)}
                                            {r.errors.length > 0 && (
                                                <span className="ml-1.5">
                                                    <Pill tone="amber">{r.errors.length === 1 ? "1 error" : `${r.errors.length} errors`}</Pill>
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell className="pr-5 text-xs text-muted-foreground">{r.received_at ? moment(r.received_at).fromNow() : "—"}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    {pages > 1 && (
                        <div className="flex items-center justify-end gap-2 border-t border-border/70 px-5 py-3">
                            <span className="text-xs text-muted-foreground">
                                Page {page} of {pages}
                            </span>
                            <Button variant="outline" size="icon" className="h-7 w-7" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                                <ChevronLeft className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="outline" size="icon" className="h-7 w-7" aria-label="Next page" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                                <ChevronRight className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    )}
                </>
            )}
            <ReportDrawer domainId={domainId} report={open} onClose={() => setOpen(null)} />
        </Section>
    )
}

type DetailLoad = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: DmarcReportDetail }

function ReportDrawer({ domainId, report, onClose }: { domainId: string; report: DmarcReportItem | null; onClose: () => void }) {
    // The answer with the report it is for: another report open is still loading
    const [answer, setAnswer] = React.useState<{ id: string; load: DetailLoad } | null>(null)
    const id = report?.id
    const load: DetailLoad = answer && answer.id === id ? answer.load : { kind: "loading" }

    React.useEffect(() => {
        if (!id) return
        let alive = true
        API.adminGetDmarcReport(domainId, id)
            .then((data) => alive && setAnswer({ id, load: { kind: "ready", data } }))
            .catch((error) => alive && setAnswer({ id, load: { kind: "error", message: apiErrorMessage(error, "Could not load the report") } }))
        return () => {
            alive = false
        }
    }, [domainId, id])

    return (
        <Sheet open={!!report} onOpenChange={(v) => !v && onClose()}>
            <SheetContent className="w-full overflow-y-auto sm:max-w-3xl">
                {report && (
                    <>
                        <SheetHeader>
                            <SheetTitle>Report from {report.org_name}</SheetTitle>
                            <SheetDescription>
                                {rangeLabel(report.begin_at, report.end_at)} (UTC) · {fmt(report.messages)} messages · report ID{" "}
                                <span className="break-all font-mono">{report.report_id}</span>
                            </SheetDescription>
                        </SheetHeader>

                        <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                            <Fact label="Passed DMARC" value={<RatePill rate={report.pass_rate} />} />
                            <Fact label="DKIM aligned" value={fmt(report.dkim_aligned)} />
                            <Fact label="SPF aligned" value={fmt(report.spf_aligned)} />
                            <Fact
                                label="Published policy"
                                value={
                                    <span className="font-mono text-[11px]">
                                        {report.policy
                                            ? [`p=${report.policy.p ?? "?"}`, report.policy.sp && `sp=${report.policy.sp}`, report.policy.pct != null && `pct=${report.policy.pct}`]
                                                  .filter(Boolean)
                                                  .join("; ")
                                            : "—"}
                                    </span>
                                }
                            />
                        </dl>

                        {report.errors.length > 0 && (
                            <div className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2">
                                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">The reporter noted errors</p>
                                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
                                    {report.errors.map((e, i) => (
                                        <li key={i}>{e}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <div className="mt-5">
                            {load.kind === "loading" ? (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Loading the rows…
                                </div>
                            ) : load.kind === "error" ? (
                                <p className="text-sm text-muted-foreground">{load.message}</p>
                            ) : (
                                <RecordsTable detail={load.data} />
                            )}
                        </div>
                    </>
                )}
            </SheetContent>
        </Sheet>
    )
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="rounded-lg border border-border/70 px-3 py-2">
            <dt className="text-[11px] text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-sm tabular-nums">{value}</dd>
        </div>
    )
}

const RESULT_TONE = (result: string) => (result === "pass" ? "text-emerald-700 dark:text-emerald-400" : result === "none" ? "text-muted-foreground" : "text-red-700 dark:text-red-400")

function RecordsTable({ detail }: { detail: DmarcReportDetail }) {
    if (detail.records.length === 0) return <p className="text-sm text-muted-foreground">This report has no rows.</p>
    return (
        <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
                {detail.records_total > detail.records.length
                    ? `The ${fmt(detail.records.length)} largest of ${fmt(detail.records_total)} rows, by message count.`
                    : `${fmt(detail.records_total)} ${detail.records_total === 1 ? "row" : "rows"}.`}
            </p>
            <div className="overflow-x-auto rounded-lg border border-border/70">
                <Table>
                    <TableHeader>
                        <TableRow className="hover:bg-transparent">
                            <TableHead>Source</TableHead>
                            <TableHead className="text-right">Count</TableHead>
                            <TableHead>Result</TableHead>
                            <TableHead>From</TableHead>
                            <TableHead>DKIM</TableHead>
                            <TableHead>SPF</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {detail.records.map((r, i) => (
                            <TableRow key={`${r.source_ip}-${i}`} className={cn(!r.dmarc_pass && "bg-red-500/[0.04] hover:bg-red-500/[0.07]")}>
                                <TableCell className="align-top">
                                    <div className="font-mono text-xs">{r.source_ip}</div>
                                    <div className="max-w-[180px] truncate text-[11px] text-muted-foreground">{r.ptr ?? "No reverse DNS"}</div>
                                </TableCell>
                                <TableCell className="text-right align-top tabular-nums">{fmt(r.count)}</TableCell>
                                <TableCell className="align-top text-xs">
                                    <Pill tone={r.dmarc_pass ? "green" : "red"}>{r.dmarc_pass ? "Pass" : "Fail"}</Pill>
                                    <div className="mt-1 text-[11px] text-muted-foreground">
                                        {r.disposition === "none" ? "Delivered" : r.disposition === "quarantine" ? "Quarantined" : r.disposition === "reject" ? "Rejected" : r.disposition}
                                    </div>
                                    {r.reasons.map((reason, j) => (
                                        <div key={j} className="text-[11px] text-muted-foreground" title={reason.comment ?? undefined}>
                                            Override: {reason.type.replace(/_/g, " ")}
                                        </div>
                                    ))}
                                </TableCell>
                                <TableCell className="align-top text-xs">
                                    <div>{r.header_from ?? "—"}</div>
                                    {r.envelope_from && <div className="text-[11px] text-muted-foreground">Envelope: {r.envelope_from}</div>}
                                </TableCell>
                                <TableCell className="align-top text-[11px]">
                                    <div className={r.dkim_aligned ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}>{r.dkim_aligned ? "Aligned" : "Not aligned"}</div>
                                    {r.dkim_auth.map((a, j) => (
                                        <div key={j} className="text-muted-foreground">
                                            <span className={RESULT_TONE(a.result)}>{a.result}</span> {a.domain}
                                            {a.selector ? ` (${a.selector})` : ""}
                                        </div>
                                    ))}
                                </TableCell>
                                <TableCell className="align-top text-[11px]">
                                    <div className={r.spf_aligned ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}>{r.spf_aligned ? "Aligned" : "Not aligned"}</div>
                                    {r.spf_auth.map((a, j) => (
                                        <div key={j} className="text-muted-foreground">
                                            <span className={RESULT_TONE(a.result)}>{a.result}</span> {a.domain}
                                        </div>
                                    ))}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    )
}

/** Who sent reports in the range. */
export function ReportersSection({ reporters }: { reporters: DmarcReporter[] }) {
    return (
        <Section title="Reporters" description="Receivers that sent reports about this domain in the range." flush>
            {reporters.length === 0 ? (
                <EmptyState title="No reporters in this range" />
            ) : (
                <ul className="divide-y divide-border/70">
                    {reporters.map((r) => (
                        <li key={`${r.org_name}-${r.email ?? ""}`} className="flex items-center justify-between gap-3 px-5 py-3">
                            <div className="min-w-0">
                                <p className="truncate text-sm">{r.org_name}</p>
                                <p className="truncate text-[11px] text-muted-foreground">{r.email ?? "—"}</p>
                            </div>
                            <div className="shrink-0 text-right text-xs">
                                <p className="tabular-nums">
                                    {fmt(r.messages)} messages · {fmt(r.reports)} {r.reports === 1 ? "report" : "reports"}
                                </p>
                                {r.last_report_at && <p className="text-[11px] text-muted-foreground">Last {moment(r.last_report_at).fromNow()}</p>}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </Section>
    )
}
