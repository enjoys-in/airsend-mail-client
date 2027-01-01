"use client"

import axios from "axios"
import Link from "next/link"
import React, { useCallback } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Activity, AlertTriangle, Building2, Globe, HardDrive, Inbox, Lock, MailPlus, RefreshCw, Send, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState, PageHeader, PageShell, Panel, Pill, RowsSkeleton, Section, Stat, StatGrid, type Tone } from "@/components/h-panel/kit"
import { useCachedApi } from "@/hooks/use-cached-api"
import { SentReciveChart } from "../../../dashboard/_components/SentReciveChart"
import { DailyChart } from "./DailyChart"
import { ANALYTICS_RANGES, bytes, fmt, share, type AnalyticsRange, type PlatformAnalyticsData, type TopTenant } from "./types"

const DEFAULT_RANGE: AnalyticsRange = "30d"

/** The page title, with the range filter (when given) right-aligned on the same row as the title. */
export function AnalyticsHeader({ actions }: { actions?: React.ReactNode }) {
  return (
    <PageHeader
      title="Analytics"
      description="Every tenant on the platform: who is using AirSend, how it is growing, and how much mail it moves."
      actions={actions}
    />
  )
}

const DOMAIN_STATUSES: { key: string; label: string; tone: Tone }[] = [
  { key: "VERIFIED", label: "Verified", tone: "green" },
  { key: "PENDING", label: "Pending", tone: "amber" },
  { key: "NOT STARTED", label: "Not started", tone: "neutral" },
  { key: "REJECTED", label: "Rejected", tone: "red" },
  { key: "SUSPENDED", label: "Suspended", tone: "red" },
]

const TENANT_TONE: Record<string, Tone> = { ACTIVE: "green", SUSPENDED: "amber", BANNED: "red" }

/**
 * h-panel /sp/analytics, super admin only: the whole platform at a glance, across every tenant. Who uses AirSend
 * (active mailboxes and tenant admins in the last 24 hours, 7 and 30 days, and mailboxes sending mail per day), how it
 * grows (domains, mailboxes, tenants, organizations), how much mail it moves, and the largest tenants. ?range= (7d,
 * 30d, 90d) picks the window of the daily charts, the mail totals and the top senders; the rest are fixed windows.
 * Every section says what its numbers count. GET /super/analytics (SuperAdminAnalytics.controller, cached a minute).
 */
export function PlatformAnalytics() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const requested = params.get("range")
  const range: AnalyticsRange = ANALYTICS_RANGES.some((r) => r.value === requested) ? (requested as AnalyticsRange) : DEFAULT_RANGE
  const rangeLabel = ANALYTICS_RANGES.find((r) => r.value === range)!.label.toLowerCase()

  const { data, error, refresh, isRefreshing } = useCachedApi<PlatformAnalyticsData>(`/api/v1/admin/super/analytics?range=${range}`)

  const setRange = useCallback((value: string) => {
    const next = new URLSearchParams(params.toString())
    if (value === DEFAULT_RANGE) next.delete("range")
    else next.set("range", value)
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [params, pathname, router])

  const header = (
    <AnalyticsHeader
      actions={
        <>
          {data && (
            <span className="text-xs text-muted-foreground">
              Updated {new Date(data.generated_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <Button variant="outline" size="sm" className="h-9" onClick={() => void refresh()} disabled={isRefreshing} aria-label="Refresh">
            <RefreshCw className={isRefreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          </Button>
          <Select value={range} onValueChange={setRange}>
            <SelectTrigger className="h-9 w-full sm:w-40" aria-label="Time range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ANALYTICS_RANGES.map((r) => (
                <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
    />
  )

  if (!data) {
    const forbidden = axios.isAxiosError(error) && error.response?.status === 403
    return (
      <PageShell>
        {header}
        {error ? (
          <Section flush>
            <EmptyState
              icon={forbidden ? Lock : AlertTriangle}
              title={forbidden ? "Super admin only" : "Could not load the analytics"}
              description={forbidden ? "These numbers are for the AirSend super admin." : error instanceof Error ? error.message : undefined}
              action={forbidden ? undefined : <Button variant="outline" size="sm" onClick={() => void refresh()}>Try again</Button>}
            />
          </Section>
        ) : (
          <Panel><RowsSkeleton rows={6} /></Panel>
        )}
      </PageShell>
    )
  }

  const { active, growth, series } = data
  const suspended = (data.tenant_status.SUSPENDED ?? 0) + (data.tenant_status.BANNED ?? 0)
  const otherDomainStatuses = Object.entries(data.domain_status).filter(([key]) => !DOMAIN_STATUSES.some((s) => s.key === key))

  return (
    <PageShell>
      {header}
      <div className="space-y-5">
        {/* ── Active users ── */}
        <div className="space-y-3">
          <div>
            <h2 className="text-sm font-medium">Active users</h2>
            <p className="text-xs text-muted-foreground">
              A mailbox is active when it was used in the window: webmail, the desktop or phone app, IMAP or SMTP. Counted
              from the moment of its last use; a mailbox never used since it was created does not count, nor do shared
              mailboxes. A tenant is active when its admin used the h-panel. Rolling windows back from now.
            </p>
          </div>
          <StatGrid>
            <Stat label="Active mailboxes · 24 hours" icon={Activity} value={fmt(active.mailboxes.d1)} hint={share(active.mailboxes.d1, active.mailboxes.total)} />
            <Stat label="Active mailboxes · 7 days" icon={Activity} value={fmt(active.mailboxes.d7)} hint={share(active.mailboxes.d7, active.mailboxes.total)} />
            <Stat label="Active mailboxes · 30 days" icon={Activity} value={fmt(active.mailboxes.d30)} hint={share(active.mailboxes.d30, active.mailboxes.total)} />
            <Stat
              label="Tenant admins active · 30 days"
              icon={Users}
              value={fmt(active.tenants.d30)}
              hint={`24 h: ${fmt(active.tenants.d1)} · 7 days: ${fmt(active.tenants.d7)} · of ${fmt(active.tenants.total)}`}
            />
          </StatGrid>
        </div>

        <DailyChart
          kind="line"
          title="Mailboxes sending mail, per day"
          description={
            <>
              Mailboxes that sent at least one message that day, {rangeLabel} (automatic forwards and replies count). The
              only day-by-day record of use: the last-use time above keeps only the latest use, so there is no daily
              count of sign-ins.
            </>
          }
          data={series}
          series={[{ key: "senders", label: "Sending mailboxes", value: active.senders.d30 }]}
          emptyTitle={`No mail sent ${rangeLabel}`}
        />
        <StatGrid className="lg:grid-cols-3">
          <Stat label="Sending mailboxes · 24 hours" icon={Send} value={fmt(active.senders.d1)} />
          <Stat label="Sending mailboxes · 7 days" icon={Send} value={fmt(active.senders.d7)} />
          <Stat label="Sending mailboxes · 30 days" icon={Send} value={fmt(active.senders.d30)} />
        </StatGrid>

        {/* ── Growth ── */}
        <Section
          flush
          title="Growth"
          description="Created today, in the last 7 and 30 days (today and the days before it), and how many exist now. Deleted ones are not counted."
        >
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead />
                  <TableHead className="text-right">Today</TableHead>
                  <TableHead className="text-right">Last 7 days</TableHead>
                  <TableHead className="text-right">Last 30 days</TableHead>
                  <TableHead className="text-right">All</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {([
                  ["Domains added", growth.domains, Globe],
                  ["Mailboxes created", growth.mailboxes, Inbox],
                  ["Tenants signed up", growth.tenants, Users],
                  ["Organizations created", growth.orgs, Building2],
                ] as const).map(([label, g, Icon]) => (
                  <TableRow key={label}>
                    <TableCell>
                      <span className="flex items-center gap-2 font-medium">
                        <Icon className="h-4 w-4 text-muted-foreground/70" />
                        {label}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(g.today)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(g.d7)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(g.d30)}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(g.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-border/70 px-5 py-3 text-xs text-muted-foreground">
            <span>Domains now:</span>
            {DOMAIN_STATUSES.filter((s) => data.domain_status[s.key]).map((s) => (
              <Pill key={s.key} tone={s.tone}>{s.label} {fmt(data.domain_status[s.key])}</Pill>
            ))}
            {otherDomainStatuses.map(([key, n]) => (
              <Pill key={key}>{key || "No status"} {fmt(n)}</Pill>
            ))}
            {Object.keys(data.domain_status).length === 0 && <span>none yet</span>}
          </div>
        </Section>

        <DailyChart
          kind="bar"
          title="New, per day"
          description={`Domains, mailboxes, tenants and organizations created each day, ${rangeLabel}. Pick one to chart it.`}
          data={series}
          series={[
            { key: "domains", label: "Domains", value: series.reduce((n, r) => n + r.domains, 0) },
            { key: "mailboxes", label: "Mailboxes", value: series.reduce((n, r) => n + r.mailboxes, 0) },
            { key: "tenants", label: "Tenants", value: series.reduce((n, r) => n + r.tenants, 0) },
            { key: "orgs", label: "Organizations", value: series.reduce((n, r) => n + r.orgs, 0) },
          ]}
          emptyTitle={`Nothing new ${rangeLabel}`}
        />

        {/* ── Mail ── */}
        <SentReciveChart chartData={series} periodLabel={`${rangeLabel}, across every tenant`} />

        {/* ── Top tenants ── */}
        <div className="grid gap-5 xl:grid-cols-2">
          <TopTable
            title="Largest tenants"
            description="By mailboxes now, with their domains."
            rows={data.top_by_mailboxes}
            columns={[
              { label: "Mailboxes", value: (t) => t.mailboxes ?? 0 },
              { label: "Domains", value: (t) => t.domains ?? 0 },
            ]}
            empty="No tenant has a mailbox yet"
          />
          <TopTable
            title="Most mail sent"
            description={`By mail sent ${rangeLabel}, with how many of their mailboxes sent it.`}
            rows={data.top_by_sent}
            columns={[
              { label: "Sent", value: (t) => t.sent ?? 0 },
              { label: "Senders", value: (t) => t.senders ?? 0 },
            ]}
            empty={`No mail sent ${rangeLabel}`}
          />
        </div>

        {/* ── Platform ── */}
        <div className="space-y-3">
          <div>
            <h2 className="text-sm font-medium">Platform</h2>
            <p className="text-xs text-muted-foreground">Storage, tenants and features now; follow-ups, mail merges and the bounce rate {rangeLabel}.</p>
          </div>
          <StatGrid>
            <Stat
              label="Storage used"
              icon={HardDrive}
              value={bytes(data.storage.used)}
              hint={data.storage.allocated ? `${Math.round((data.storage.used / data.storage.allocated) * 100)}% of ${bytes(data.storage.allocated)} allocated` : undefined}
            />
            <Stat
              label="Bounce rate"
              icon={AlertTriangle}
              value={data.mail.bounce_rate === null ? "—" : `${data.mail.bounce_rate}%`}
              hint={`${fmt(data.mail.bounced)} bounced of ${fmt(data.mail.sent)} sent`}
            />
            <Stat label="Shared mailboxes" icon={Inbox} value={fmt(data.features.shared_mailboxes)} hint={`${fmt(data.features.mailbox_shares)} active mailbox shares`} />
            <Stat label="Suspended or banned tenants" icon={Lock} value={fmt(suspended)} hint={`of ${fmt(active.tenants.total)} tenants`} />
            <Stat label="Follow-ups set" icon={MailPlus} value={fmt(data.features.follow_ups)} hint={rangeLabel} />
            <Stat label="Mail merges" icon={Send} value={fmt(data.features.mail_merges)} hint={`${fmt(data.features.mail_merge_sent)} messages sent, ${rangeLabel}`} />
          </StatGrid>
          <Panel className="flex flex-wrap items-center gap-2 px-5 py-3 text-xs text-muted-foreground">
            <span>Plans:</span>
            {data.plans.map((p) => (
              <Pill key={p.plan} tone={p.plan === "free" ? "neutral" : "violet"}>
                {p.plan} {fmt(p.tenants)}
              </Pill>
            ))}
            <span className="ml-2">Tenants:</span>
            {Object.entries(data.tenant_status).map(([status, n]) => (
              <Pill key={status} tone={TENANT_TONE[status] ?? "neutral"}>
                {status.toLowerCase()} {fmt(n)}
              </Pill>
            ))}
          </Panel>
        </div>
      </div>
    </PageShell>
  )
}

function TopTable({
  title,
  description,
  rows,
  columns,
  empty,
}: {
  title: string
  description: string
  rows: TopTenant[]
  columns: { label: string; value: (t: TopTenant) => number }[]
  empty: string
}) {
  return (
    <Section flush title={title} description={description}>
      {rows.length === 0 ? (
        <EmptyState title={empty} />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tenant</TableHead>
                <TableHead>Plan</TableHead>
                {columns.map((c) => (
                  <TableHead key={c.label} className="text-right">{c.label}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="max-w-[260px]">
                    <Link href={`/h-panel/sp/tenants/${t.id}`} className="block truncate font-medium hover:underline">
                      {t.name || t.email}
                    </Link>
                    <span className="flex items-center gap-1.5">
                      {t.name && <span className="truncate text-xs text-muted-foreground">{t.email}</span>}
                      {t.status && t.status !== "ACTIVE" && <Pill tone={TENANT_TONE[t.status] ?? "neutral"}>{t.status.toLowerCase()}</Pill>}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{t.plan}</TableCell>
                  {columns.map((c) => (
                    <TableCell key={c.label} className="text-right tabular-nums">{fmt(c.value(t))}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Section>
  )
}
