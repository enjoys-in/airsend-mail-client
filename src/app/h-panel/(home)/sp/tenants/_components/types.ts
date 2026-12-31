import type { Tone } from "@/components/h-panel/kit"

export type TenantStatus = "ACTIVE" | "SUSPENDED" | "BANNED"

export interface TenantRow {
  id: string
  email: string
  name: string
  picture: string | null
  plan: string
  status: TenantStatus
  status_reason: string | null
  status_changed_at: string | null
  created_at: string
  /** Its last use: its own, or its latest mailbox's, whichever is later (the inactivity cleanup reads the same). */
  last_active_at: string | null
  /** When the 30-day inactivity warning went out (cleared once it is used again). */
  inactivity_warned_at: string | null
  /** When its mailboxes were deleted for inactivity. */
  inactivity_purged_at: string | null
  /** A delete or cleanup the super admin scheduled, and when it runs. */
  scheduled_action: "delete" | "cleanup" | null
  scheduled_at: string | null
  scheduled_by: string | null
  domains: number
  mailboxes: number
}

export interface TenantsPage {
  tenants: TenantRow[]
  total: number
  page: number
  page_size: number
  plans: string[]
}

export interface TenantDomain {
  id: string
  domain_name: string
  status: string
  status_before_suspend: string | null
  suspended_by: "tenant" | "domain" | null
  created_at: string
  org_name: string | null
  mailboxes: number
}

export interface TenantMailbox {
  id: number
  email: string
  name: string | null
  status: string
  usage: number
  mailbox_size: number
  type: string | null
  account_origin: string | null
  created_at: string
  /** Last use: web or desktop session, IMAP or SMTP sign-in. */
  last_active_at: string | null
  domain_name: string
  domain_status: string
}

export interface TenantOrg {
  id: number
  name: string
  title: string | null
  phone: string | null
  address: string | null
  report_email: string | null
  created_at: string
  domains: number
}

export interface TenantDetailData {
  tenant: Omit<TenantRow, "domains" | "mailboxes"> & { features: Record<string, boolean> }
  domains: TenantDomain[]
  mailboxes: TenantMailbox[]
  orgs: TenantOrg[]
  plans: string[]
  /** The inactivity cleanup's days: the warning, then the mailboxes go. */
  inactivity: { warn_days: number; purge_days: number }
}

/** "3 days ago", "just now", or "Never". */
export function lastActiveLabel(when: string | null | undefined): string {
  if (!when) return "Never"
  const ms = Date.now() - new Date(when).getTime()
  if (!Number.isFinite(ms)) return "Never"
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 2) return "Just now"
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  return days === 1 ? "Yesterday" : `${days} days ago`
}

/** Whole days since a date (0 when none). */
export function daysSince(when: string | null | undefined): number {
  if (!when) return 0
  return Math.max(0, Math.floor((Date.now() - new Date(when).getTime()) / 86_400_000))
}

export const STATUS_TONE: Record<string, Tone> = {
  ACTIVE: "green",
  VERIFIED: "green",
  SUSPENDED: "amber",
  PENDING: "amber",
  "NOT STARTED": "neutral",
  INACTIVE: "neutral",
  BANNED: "red",
  BLOCKED: "red",
  REJECTED: "red",
}

export function errorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
  return message || (error instanceof Error ? error.message : fallback)
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "0 B"
  const units = ["B", "KB", "MB", "GB", "TB"]
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`
}
