"use client"

import axios from "axios"
import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Inbox, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/components/ui/use-toast"
import { EmptyState, Pill, RowsSkeleton, Section } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { useDebounce } from "@/hooks/use-debounce"
import { cn } from "@/lib/utils"
import { STATUS_TONE, errorMessage, lastActiveLabel } from "../../tenants/_components/types"
import { bytes, fmt, fraction, type MailboxRow, type MailboxSort, type MailboxesPage } from "./types"

const LIMIT = 50
/** At or over this share of its quota a mailbox's storage shows in the warning colour (the API's near_full threshold). */
const WARN_AT = 0.9

type Column = { key: MailboxSort; label: string; numeric?: boolean }
const COLUMNS: Column[] = [
  { key: "sent", label: "Sent", numeric: true },
  { key: "received", label: "Received", numeric: true },
  { key: "bounced", label: "Bounced", numeric: true },
  { key: "spam", label: "Spam", numeric: true },
  { key: "last_active_at", label: "Last active" },
]

/**
 * Every mailbox in the scope (one tenant, one of its domains, or the whole platform) with its mail over the range and
 * its storage now: GET /super/analytics/mailboxes, 50 a page, sorted by any column, searched by address or name;
 * "Export CSV" downloads every matching row (format=csv). A row opens its tenant. An API without the endpoint (404)
 * hides the section.
 */
export function MailboxesTable({ range, rangeLabel, tenant, domain }: {
  range: string
  rangeLabel: string
  tenant: string | null
  domain: string | null
}) {
  const { toast } = useToast()
  const [search, setSearch] = useState("")
  const q = useDebounce(search.trim(), 350)
  const [sort, setSort] = useState<MailboxSort>("sent")
  const [order, setOrder] = useState<"asc" | "desc">("desc")
  const [data, setData] = useState<MailboxesPage | null>(null)
  const [answered, setAnswered] = useState<string | null>(null)
  const [failed, setFailed] = useState("")
  const [missing, setMissing] = useState(false)
  const [exporting, setExporting] = useState(false)

  const filters = { range, tenant: tenant ?? undefined, domain: tenant ? domain ?? undefined : undefined, q: q || undefined, sort, order }
  const filterKey = JSON.stringify(filters)
  // The page belongs to the filters it was picked under: a new scope, search or sort starts at the first page
  const [paged, setPaged] = useState({ filterKey, page: 1 })
  const page = paged.filterKey === filterKey ? paged.page : 1
  const setPage = (n: number) => setPaged({ filterKey, page: n })
  const key = JSON.stringify({ ...filters, page })
  const loading = answered !== key

  useEffect(() => {
    let cancelled = false
    API.superAnalyticsMailboxes({ ...filters, page, limit: LIMIT })
      .then(({ data: body }) => {
        if (cancelled) return
        if (!body.success) throw new Error(body.message)
        const result = body.result as MailboxesPage
        setData({ total: Number(result?.total) || 0, rows: Array.isArray(result?.rows) ? result.rows : [] })
        setFailed("")
        setMissing(false)
      })
      .catch((error) => {
        if (cancelled) return
        if (axios.isAxiosError(error) && error.response?.status === 404) setMissing(true)
        else setFailed(errorMessage(error, "Could not load the mailboxes"))
      })
      .finally(() => !cancelled && setAnswered(key))
    return () => {
      cancelled = true
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  if (missing) return null

  const sortBy = (column: MailboxSort) => {
    if (column === sort) setOrder(order === "desc" ? "asc" : "desc")
    else {
      setSort(column)
      // Addresses read A→Z first; numbers and dates largest / latest first
      setOrder(column === "email" ? "asc" : "desc")
    }
  }

  const exportCsv = async () => {
    setExporting(true)
    try {
      const { data: blob } = await API.superAnalyticsMailboxesCsv(filters)
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `airsend-mailboxes-${range}-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      toast({ variant: "destructive", title: errorMessage(error, "Could not export the mailboxes") })
    } finally {
      setExporting(false)
    }
  }

  const rows = data?.rows ?? []
  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1
  const header = (column: MailboxSort, label: string, className?: string) => (
    <TableHead className={className} aria-sort={sort === column ? (order === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => sortBy(column)}
        className={cn("inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground", sort === column && "text-foreground")}
      >
        {label}
        {sort === column ? (
          order === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-40" />
        )}
      </button>
    </TableHead>
  )

  return (
    <Section
      flush
      title="Mailboxes"
      description={`Mail sent, received, bounced and filed to Spam ${rangeLabel}, and storage now. Sort by any column; a row opens its tenant.`}
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border/70 px-4 py-3">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by address or name"
            className="h-9 pl-8 text-sm"
            aria-label="Search mailboxes"
          />
        </div>
        {data && <span className="text-xs tabular-nums text-muted-foreground">{fmt(data.total)} mailboxes</span>}
        <Button variant="outline" size="sm" className="ml-auto h-9 gap-1.5" onClick={() => void exportCsv()} disabled={exporting || !data?.total}>
          <Download className="h-4 w-4" /> {exporting ? "Exporting…" : "Export CSV"}
        </Button>
      </div>

      {failed && !data ? (
        <EmptyState title="Could not load the mailboxes" description={failed} />
      ) : loading && !data ? (
        <div className="p-4"><RowsSkeleton rows={6} /></div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Inbox} title={q ? "No mailbox matches" : "No mailboxes"} />
      ) : (
        <div className="max-h-[calc(100vh-16rem)] min-h-[200px] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow className="hover:bg-transparent">
                {header("email", "Mailbox", "pl-5")}
                <TableHead>Status</TableHead>
                <TableHead>Plan</TableHead>
                {COLUMNS.map((c) => header(c.key, c.label, c.numeric ? "text-right" : undefined))}
                {header("usage_pct", "Storage", "pr-5")}
              </TableRow>
            </TableHeader>
            <TableBody className={loading ? "opacity-60" : undefined}>
              {rows.map((m) => (
                <MailboxTableRow key={String(m.id)} row={m} tenant={m.tenant_id || tenant} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {data && pages > 1 && (
        <div className="flex items-center justify-between border-t border-border/70 px-4 py-2 text-xs text-muted-foreground">
          <span>Page {page} of {pages}</span>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" className="h-7 px-2" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="h-7 px-2" disabled={page >= pages || loading} onClick={() => setPage(page + 1)} aria-label="Next page">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </Section>
  )
}

function MailboxTableRow({ row: m, tenant }: { row: MailboxRow; tenant: string | null }) {
  const used = fraction(m.usage, m.mailbox_size)
  const warn = used >= WARN_AT
  const type = m.type && m.type.toUpperCase() !== "USER" ? m.type.toLowerCase() : null
  const identity = (
    <>
      <span className="block truncate text-sm font-medium">{m.email}</span>
      <span className="block truncate text-xs text-muted-foreground">
        {m.name ? `${m.name} · ` : ""}{m.domain}
      </span>
    </>
  )
  return (
    <TableRow>
      <TableCell className="max-w-[280px] pl-5">
        <div className="flex items-center gap-1.5">
          {tenant ? (
            <Link href={`/h-panel/sp/tenants/${tenant}`} className="min-w-0 hover:underline">{identity}</Link>
          ) : (
            <div className="min-w-0">{identity}</div>
          )}
          {type && <Pill>{type}</Pill>}
        </div>
      </TableCell>
      <TableCell>
        <Pill tone={STATUS_TONE[m.status?.toUpperCase()] ?? "neutral"}>{(m.status || "unknown").toLowerCase()}</Pill>
      </TableCell>
      <TableCell>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Pill tone={m.plan === "free" ? "neutral" : "violet"}>{m.plan}</Pill>
          {m.custom && <Pill tone="blue">Custom</Pill>}
        </span>
      </TableCell>
      <TableCell className="text-right tabular-nums">{fmt(m.sent)}</TableCell>
      <TableCell className="text-right tabular-nums">{fmt(m.received)}</TableCell>
      <TableCell className={cn("text-right tabular-nums", m.bounced ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>{fmt(m.bounced)}</TableCell>
      <TableCell className={cn("text-right tabular-nums", !m.spam && "text-muted-foreground")}>{fmt(m.spam)}</TableCell>
      <TableCell className="whitespace-nowrap text-sm text-muted-foreground" title={m.last_active_at ? new Date(m.last_active_at).toLocaleString() : undefined}>
        {lastActiveLabel(m.last_active_at)}
      </TableCell>
      <TableCell className="min-w-[150px] pr-5">
        <UsageBar used={m.usage} total={m.mailbox_size} warn={warn} />
      </TableCell>
    </TableRow>
  )
}

/** used / quota, with a thin bar that turns the warning colour at 90%. */
export function UsageBar({ used, total, warn }: { used: number; total: number; warn?: boolean }) {
  const pct = Math.min(100, Math.round(fraction(used, total) * 100))
  return (
    <div className="space-y-1">
      <div className={cn("flex items-baseline justify-between gap-2 whitespace-nowrap text-xs tabular-nums", warn ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
        <span>{bytes(used)} / {total ? bytes(total) : "—"}</span>
        <span>{total ? `${pct}%` : ""}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className={cn("h-full rounded-full", warn ? "bg-amber-500" : "bg-indigo-500")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
