/** GET /api/v1/admin/super/analytics (airsend-api SuperAdminAnalytics.controller). */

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
  mail: { sent: number; received: number; bounced: number; bounce_rate: number | null }
  storage: { used: number; allocated: number }
  features: { shared_mailboxes: number; mailbox_shares: number; follow_ups: number; mail_merges: number; mail_merge_sent: number }
  series: DayRow[]
  top_by_mailboxes: TopTenant[]
  top_by_sent: TopTenant[]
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

/** A YYYY-MM-DD day in local time (new Date("YYYY-MM-DD") is UTC midnight, a day early west of Greenwich). */
export function localDay(value: string): Date {
  const [y, m, d] = String(value).split("-").map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}
