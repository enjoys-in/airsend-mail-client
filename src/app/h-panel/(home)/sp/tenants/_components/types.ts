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
