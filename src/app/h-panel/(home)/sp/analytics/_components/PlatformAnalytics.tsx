"use client"

import axios from "axios"
import Link from "next/link"
import React, { useCallback } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Activity, AlertTriangle, Building2, Globe, HardDrive, Inbox, Lock, MailPlus, MailWarning, RefreshCw, Send, ShieldAlert, Trash2, Users, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState, PageHeader, PageShell, Panel, Pill, RowsSkeleton, Section, Stat, StatGrid, type Tone } from "@/components/h-panel/kit"
import { useCachedApi } from "@/hooks/use-cached-api"
import { cn } from "@/lib/utils"
import { SentReciveChart } from "../../../dashboard/_components/SentReciveChart"
import type { TenantDetailData } from "../../tenants/_components/types"
import { DailyChart } from "./DailyChart"
import { MailboxesTable } from "./MailboxesTable"
import { RecordedChart } from "./RecordedChart"
import { StorageByPlan } from "./StorageByPlan"
import { TenantPicker } from "./TenantPicker"
import {
  ANALYTICS_RANGES, bytes, fmt, longDay, scopeQuery, share,
  type AnalyticsRange, type PlatformAnalyticsData, type TopBounce, type TopReceived, type TopTenant,
} from "./types"

const DEFAULT_RANGE: AnalyticsRange = "30d"
const ALL_DOMAINS = "all"

/** The page title, with the filters (when given) right-aligned on the same row as the title; scope replaces the description. */
export function AnalyticsHeader({ actions, scope }: { actions?: React.ReactNode; scope?: React.ReactNode }) {
  return (
    <PageHeader
      title="Analytics"
      description={scope ?? "Every tenant on the platform: who is using AirSend, how it is growing, and how much mail it moves."}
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
 * (active mailboxes and tenant admins in the last 24 hours, 7 and 30 days, daily active counts, and mailboxes sending
 * mail per day), how it grows and what is deleted (domains, mailboxes, tenants, organizations), how much mail it moves
 * (and files to Spam), storage per plan and over time, the largest tenants, and every mailbox. ?range= (7d, 30d, 90d)
 * picks the window of the daily charts, the mail totals and the top lists; the rest are fixed windows. ?tenant= (and
 * ?domain=, one of its domains) scopes everything to that tenant. Every section says what its numbers count.
 * GET /super/analytics (SuperAdminAnalytics.controller, cached a minute); sections fed by fields an older API does not
 * send are hidden.
 */
export function PlatformAnalytics() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const requested = params.get("range")
  const range: AnalyticsRange = ANALYTICS_RANGES.some((r) => r.value === requested) ? (requested as AnalyticsRange) : DEFAULT_RANGE
  const rangeLabel = ANALYTICS_RANGES.find((r) => r.value === range)!.label.toLowerCase()
  const tenant = params.get("tenant") || null
  const domain = tenant ? params.get("domain") || null : null

  const { data, error, refresh, isRefreshing } = useCachedApi<PlatformAnalyticsData>(
    `/api/v1/admin/super/analytics?${scopeQuery(range, tenant, domain).toString()}`,
  )
  // The picked tenant's name and domains (the domain select), from its page's API
  const { data: detail } = useCachedApi<Pick<TenantDetailData, "tenant" | "domains">>(
    tenant ? `/api/v1/admin/super/tenants/${encodeURIComponent(tenant)}` : null,
  )

  /** Sets (or with null / the default, removes) query parameters, keeping the rest. */
  const setParams = useCallback((patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString())
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) next.delete(key)
      else next.set(key, value)
    }
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [params, pathname, router])
  const setRange = (value: string) => setParams({ range: value === DEFAULT_RANGE ? null : value })
  // A new tenant drops the domain: it was one of the old tenant's
  const setTenant = (id: string | null) => setParams({ tenant: id, domain: null })
  const setDomain = (value: string) => setParams({ domain: value === ALL_DOMAINS ? null : value })

  const scopeTenant = data?.scope?.tenant ?? (detail?.tenant ? { id: detail.tenant.id, email: detail.tenant.email, name: detail.tenant.name, plan: detail.tenant.plan } : null)
  const domains = detail?.domains ?? []
  const scopeDomainName = data?.scope?.domain?.name ?? domains.find((d) => d.id === domain)?.domain_name ?? null
  const tenantLabel = scopeTenant ? scopeTenant.name || scopeTenant.email : null

  const scope = tenant ? (
    <>
      <Link href={`/h-panel/sp/tenants/${tenant}`} className="font-medium text-foreground hover:underline">{tenantLabel ?? "This tenant"}</Link>
      {scopeTenant?.name && <> ({scopeTenant.email})</>}
      {scopeTenant?.plan && <> · {scopeTenant.plan} plan</>}
      {domain && <> · <span className="font-medium text-foreground">{scopeDomainName ?? "one domain"}</span> only</>}
      {": its mailboxes, their mail and storage."}
    </>
  ) : undefined

  const header = (
    <AnalyticsHeader
      scope={scope}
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
  // The scope: every tenant, or one (and one of its domains), in the URL like the range
  const scopeBar = (
    <div className="-mt-2 mb-5 flex flex-wrap items-center gap-2">
      <span className="hidden text-xs text-muted-foreground sm:inline">Showing</span>
      <TenantPicker value={tenant} label={tenantLabel} onChange={setTenant} />
      {tenant && domains.length > 0 && (
        <Select value={domain ?? ALL_DOMAINS} onValueChange={setDomain}>
          <SelectTrigger className="h-9 w-full sm:w-48" aria-label="Domain">
            <span className="flex min-w-0 items-center gap-2">
              <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate"><SelectValue /></span>
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_DOMAINS}>All domains</SelectItem>
            {domains.map((d) => (
              <SelectItem key={d.id} value={d.id}>{d.domain_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {tenant && (
        <Button variant="ghost" size="sm" className="h-9 gap-1.5 text-muted-foreground" onClick={() => setTenant(null)}>
          <X className="h-4 w-4" /> All tenants
        </Button>
      )}
    </div>
  )

  if (!data) {
    const forbidden = axios.isAxiosError(error) && error.response?.status === 403
    return (
      <PageShell>
        {header}
        {scopeBar}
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
  // An API that predates scoping ignores ?tenant= and answers for the whole platform: say so rather than mislabel it
  const unscoped = !!tenant && !data.scope
  const hasSpam = typeof data.mail.spam === "number"
  const rangeFrom = (data.range.from ?? "").slice(0, 10)
  const deletions = data.deletions
  // The deletion totals cover the range, or from the day the log started when that is later
  const deletionsHint = deletions?.since && deletions.since > rangeFrom ? `since ${longDay(deletions.since)}` : rangeLabel

  return (
    <PageShell>
      {header}
      {scopeBar}
      <div className="space-y-5">
        {unscoped && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              The API does not scope analytics to a tenant yet: the numbers below are for the whole platform. The
              tenant&apos;s own page shows its domains and mailboxes.
            </span>
          </div>
        )}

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

        <RecordedChart
          kind="line"
          title="Daily active"
          description="Mailboxes used and tenant admins active each day (webmail, the apps, IMAP, SMTP; the h-panel for tenants). Pick one to chart it."
          recorded={data.daily_active}
          series={(rows) => [
            { key: "mailboxes", label: "Mailboxes", value: rows.length ? rows[rows.length - 1].mailboxes : 0 },
            { key: "tenants", label: "Tenants", value: rows.length ? rows[rows.length - 1].tenants : 0 },
          ]}
          emptyTitle={`No activity recorded ${rangeLabel}`}
        />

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

        {/* ── Deleted ── */}
        {deletions && (
          <div className="space-y-3">
            <div>
              <h2 className="text-sm font-medium">Deleted</h2>
              <p className="text-xs text-muted-foreground">
                Tenants, domains and mailboxes deleted, by their owner, the super admin or the inactivity cleanup.
              </p>
            </div>
            {deletions.since && (
              <StatGrid className="lg:grid-cols-3">
                <Stat label="Tenants deleted" icon={Trash2} value={fmt(deletions.totals?.tenants ?? 0)} hint={deletionsHint} />
                <Stat label="Domains deleted" icon={Trash2} value={fmt(deletions.totals?.domains ?? 0)} hint={deletionsHint} />
                <Stat label="Mailboxes deleted" icon={Trash2} value={fmt(deletions.totals?.mailboxes ?? 0)} hint={deletionsHint} />
              </StatGrid>
            )}
            <RecordedChart
              kind="bar"
              title="Deleted, per day"
              description="Tenants, domains and mailboxes deleted each day. Pick one to chart it."
              recorded={deletions}
              series={(rows) => [
                { key: "tenants", label: "Tenants", value: rows.reduce((n, r) => n + (Number(r.tenants) || 0), 0) },
                { key: "domains", label: "Domains", value: rows.reduce((n, r) => n + (Number(r.domains) || 0), 0) },
                { key: "mailboxes", label: "Mailboxes", value: rows.reduce((n, r) => n + (Number(r.mailboxes) || 0), 0) },
              ]}
              emptyTitle={`Nothing deleted ${rangeLabel}`}
            />
          </div>
        )}

        {/* ── Mail ── */}
        <SentReciveChart chartData={series} showSpam={hasSpam} periodLabel={tenant && !unscoped ? rangeLabel : `${rangeLabel}, across every tenant`} />

        {/* ── Top tenants (the whole platform only: a picked tenant would be the one row) ── */}
        {!tenant && (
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
          {data.top_by_received && (
            <TopTable<TopReceived>
              title="Most mail received"
              description={`By mail received ${rangeLabel}, with their mailboxes.`}
              rows={data.top_by_received}
              columns={[
                { label: "Received", value: (t) => fmt(t.received) },
                { label: "Mailboxes", value: (t) => fmt(t.mailboxes) },
              ]}
              empty={`No mail received ${rangeLabel}`}
            />
          )}
          {data.top_by_bounce_rate && (
            <TopTable<TopBounce>
              title="Highest bounce rate"
              description={`Bounced of sent ${rangeLabel}, for tenants that sent at least 50 messages.`}
              rows={data.top_by_bounce_rate}
              columns={[
                { label: "Bounce rate", value: (t) => `${t.bounce_rate}%`, tone: (t) => (t.bounce_rate >= 5 ? "text-red-600 dark:text-red-400" : undefined) },
                { label: "Bounced", value: (t) => fmt(t.bounced) },
                { label: "Sent", value: (t) => fmt(t.sent) },
              ]}
              empty={`No tenant sent 50 messages ${rangeLabel}`}
            />
          )}
        </div>
        )}

        {/* ── Platform ── */}
        <div className="space-y-3">
          <div>
            <h2 className="text-sm font-medium">{tenant ? "Storage and features" : "Platform"}</h2>
            <p className="text-xs text-muted-foreground">
              Storage, tenants and features now; follow-ups, mail merges, the bounce rate{hasSpam ? " and mail filed to Spam" : ""} {rangeLabel}.
            </p>
          </div>
          <StatGrid>
            <Stat
              label="Storage used"
              icon={HardDrive}
              value={bytes(data.storage.used)}
              hint={data.storage.allocated ? `${Math.round((data.storage.used / data.storage.allocated) * 100)}% of ${bytes(data.storage.allocated)} allocated` : undefined}
            />
            {data.near_full && (
              <Stat
                label="Mailboxes near full"
                icon={MailWarning}
                value={fmt(data.near_full.count)}
                hint={`at ${Math.round((data.near_full.threshold || 0.9) * 100)}% of their quota or more`}
              />
            )}
            <Stat
              label="Bounce rate"
              icon={AlertTriangle}
              value={data.mail.bounce_rate === null ? "—" : `${data.mail.bounce_rate}%`}
              hint={`${fmt(data.mail.bounced)} bounced of ${fmt(data.mail.sent)} sent`}
            />
            {hasSpam && (
              <Stat
                label="Mail filed to Spam"
                icon={ShieldAlert}
                value={fmt(data.mail.spam ?? 0)}
                hint={data.mail.received ? `${share(data.mail.spam ?? 0, data.mail.received)} received` : rangeLabel}
              />
            )}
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

        {/* ── Storage ── */}
        {data.storage_by_plan && <StorageByPlan rows={data.storage_by_plan} scoped={!!tenant && !unscoped} />}
        <RecordedChart
          kind="line"
          title="Storage over time"
          description="Storage used by every mailbox, and allocated to them, at the end of each day. Pick one to chart it."
          recorded={data.storage_history}
          series={(rows) => [
            { key: "used", label: "Used", value: rows.length ? rows[rows.length - 1].used : 0 },
            { key: "allocated", label: "Allocated", value: rows.length ? rows[rows.length - 1].allocated : 0 },
          ]}
          emptyTitle="No storage recorded"
          format={bytes}
        />

        {/* ── Every mailbox in the scope ── */}
        <MailboxesTable range={range} rangeLabel={rangeLabel} tenant={tenant} domain={domain} />
      </div>
    </PageShell>
  )
}

type TopRow = Pick<TopTenant, "id" | "email" | "name" | "plan" | "status">

function TopTable<T extends TopRow = TopTenant>({
  title,
  description,
  rows,
  columns,
  empty,
}: {
  title: string
  description: string
  rows: T[]
  /** A number is formatted as a count; a string shows as given. tone: a class for the cell (a warning colour). */
  columns: { label: string; value: (t: T) => number | string; tone?: (t: T) => string | undefined }[]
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
                  {columns.map((c) => {
                    const v = c.value(t)
                    return (
                      <TableCell key={c.label} className={cn("text-right tabular-nums", c.tone?.(t))}>{typeof v === "number" ? fmt(v) : v}</TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Section>
  )
}
