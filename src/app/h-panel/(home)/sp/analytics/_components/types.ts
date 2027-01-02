/**
 * GET /api/v1/admin/super/analytics?range=&tenant=&domain= (airsend-api SuperAdminAnalytics.controller) and
 * GET /api/v1/admin/super/analytics/mailboxes. The fields marked "newer API" are missing from an API that predates
 * them: the page hides what they feed, so it works against both.
 */

export const ANALYTICS_RANGES = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
] as const
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number]["value"]

/** Rolling windows from now. */
export interface ActiveWindows {
  d1: number
  d7: number
  d30: number
}

/** Created today, in the last 7 and 30 calendar days (today included), and all that exist now. */
export interface GrowthCounts {
  today: number
  d7: number
  d30: number
  total: number
}

export interface DayRow {
  date: string
  domains: number
  mailboxes: number
  tenants: number
  orgs: number
  sent: number
  received: number
  bounced: number
  /** Mailboxes that sent mail that day. */
  senders: number
  /** Mail filed to Spam that day (newer API). */
  spam?: number
}

export interface TopTenant {
  id: string
  email: string
  name: string | null
  plan: string
  status: string
  mailboxes?: number
  domains?: number
  sent?: number
  senders?: number
}

/** The tenant (and domain) the numbers are scoped to; null when platform-wide. */
export interface AnalyticsScope {
  tenant: { id: string; email: string; name: string | null; plan: string } | null
  domain: { id: string; name: string } | null
}

/** One plan: its default size per mailbox, who is on it and the storage its mailboxes use and are given. */
export interface PlanStorage {
  plan: string
  default_mailbox_size: number
  tenants: number
  mailboxes: number
  /** Mailboxes given a size of their own (a plan override), not the plan's default. */
  custom_mailboxes: number
  used: number
  allocated: number
}

export interface TopReceived {
  id: string
  email: string
  name: string | null
  plan: string
  status: string
  received: number
  mailboxes: number
}

export interface TopBounce {
  id: string
  email: string
  name: string | null
  plan: string
  status: string
  sent: number
  bounced: number
  /** Percent, like mail.bounce_rate. */
  bounce_rate: number
}

/**
 * A daily record the API started keeping at some deploy: since is its first day (null while nothing is recorded yet),
 * so days before it are not zero but unknown.
 */
export interface Recorded<Row> {
  since: string | null
  series: Row[]
}

export interface DailyActiveRow { date: string; mailboxes: number; tenants: number }
export interface StorageRow { date: string; used: number; allocated: number }
export interface DeletionRow { date: string; tenants: number; domains: number; mailboxes: number }

export interface PlatformAnalyticsData {
  generated_at: string
  range: { key: AnalyticsRange; days: number; from: string | null; to: string | null }
  active: {
    /** Non-shared mailboxes with a recorded use in the window; total: every non-shared mailbox. */
    mailboxes: ActiveWindows & { total: number }
    /** Tenants whose admin used the h-panel in the window; total: every tenant. */
    tenants: ActiveWindows & { total: number }
    /** Mailboxes that sent mail in the window. */
    senders: ActiveWindows
  }
  growth: { domains: GrowthCounts; mailboxes: GrowthCounts; tenants: GrowthCounts; orgs: GrowthCounts }
  domain_status: Record<string, number>
  tenant_status: Record<string, number>
  plans: { plan: string; tenants: number }[]
  /** spam: mail filed to Spam over the range (newer API). */
  mail: { sent: number; received: number; bounced: number; bounce_rate: number | null; spam?: number }
  storage: { used: number; allocated: number }
  features: { shared_mailboxes: number; mailbox_shares: number; follow_ups: number; mail_merges: number; mail_merge_sent: number }
  series: DayRow[]
  top_by_mailboxes: TopTenant[]
  top_by_sent: TopTenant[]

  // ── newer API ──
  scope?: AnalyticsScope
  storage_by_plan?: PlanStorage[]
  /** Mailboxes at or over threshold (a fraction) of their quota. */
  near_full?: { count: number; threshold: number }
  top_by_received?: TopReceived[]
  /** Only tenants that sent at least 50 messages in the range. */
  top_by_bounce_rate?: TopBounce[]
  daily_active?: Recorded<DailyActiveRow>
  storage_history?: Recorded<StorageRow>
  deletions?: Recorded<DeletionRow> & { totals: { tenants: number; domains: number; mailboxes: number } }
}

export const MAILBOX_SORTS = ["sent", "received", "bounced", "spam", "usage", "usage_pct", "last_active_at", "email"] as const
export type MailboxSort = (typeof MAILBOX_SORTS)[number]

/** One mailbox of GET /super/analytics/mailboxes: its mail over the range and its storage now. */
export interface MailboxRow {
  id: number | string
  email: string
  name: string | null
  /** Its domain's name. */
  domain: string
  status: string
  type: string | null
  plan: string
  /** Given a size of its own, not its plan's default. */
  custom: boolean
  sent: number
  received: number
  bounced: number
  spam: number
  last_active_at: string | null
  usage: number
  mailbox_size: number
  /** Its tenant (the domain's owner), to link the row when the table is platform-wide. */
  tenant_id?: string | null
}

export interface MailboxesPage {
  total: number
  rows: MailboxRow[]
}

/** The page's query string for the API: the range and the scope. */
export function scopeQuery(range: string, tenant: string | null, domain: string | null): URLSearchParams {
  const qs = new URLSearchParams({ range })
  if (tenant) {
    qs.set("tenant", tenant)
    if (domain) qs.set("domain", domain)
  }
  return qs
}

const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"]
export function bytes(n: number): string {
  let v = Number(n) || 0
  let i = 0
  while (v >= 1024 && i < UNITS.length - 1) { v /= 1024; i++ }
  return `${v >= 10 || i === 0 ? Math.round(v) : v.toFixed(1)} ${UNITS[i]}`
}

export const fmt = (n: number) => (Number(n) || 0).toLocaleString()

/** "x% of total", or "" when there is no total. */
export function share(part: number, total: number): string {
  if (!total) return ""
  const pct = (part / total) * 100
  return `${pct >= 10 || pct === 0 ? Math.round(pct) : pct.toFixed(1)}% of ${fmt(total)}`
}

/** used / quota as a fraction (0 when there is no quota). */
export function fraction(used: number, total: number): number {
  return total > 0 ? Math.max(0, used / total) : 0
}

/** A YYYY-MM-DD day in local time (new Date("YYYY-MM-DD") is UTC midnight, a day early west of Greenwich). */
export function localDay(value: string): Date {
  const [y, m, d] = String(value).split("-").map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/** "Jan 2, 2027" for a YYYY-MM-DD day. */
export const longDay = (value: string) => localDay(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
