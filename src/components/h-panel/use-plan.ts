"use client"

import { useEffect, useState } from "react"
import { API } from "@/lib/api/handler"

/** What one mailbox gets (mailbox_size in bytes). A custom plan can change each of them. */
export interface MailboxLimits {
  mailbox_size: number
  emails_per_day: number
  emails_per_minute: number
  api_send_per_min: number
  api_get_per_min: number
}

/** GET /api/v1/admin/plan. null limit = no limit. */
export interface AdminPlan {
  id: string
  name: string
  paid: boolean
  limits: {
    domains: number | null
    mailboxes: number | null
    organizations: number | null
  } & MailboxLimits
  usage: { domains: number; mailboxes: number; organizations: number }
  /** The plans this admin may give a mailbox, their own first. */
  mailbox_plans: { id: string; name: string; limits: MailboxLimits }[]
  /** The most a custom setting may be. */
  custom_max: MailboxLimits
}

/** The signed-in admin's plan; null while loading and on an API without plans (then nothing about plans is shown). */
export function useAdminPlan(): AdminPlan | null {
  const [plan, setPlan] = useState<AdminPlan | null>(null)
  useEffect(() => {
    let active = true
    API.handleGetPlan()
      .then(({ data }) => active && data?.success && setPlan(data.result))
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])
  return plan
}

/** "550 MB", "1.2 GB" */
export const planSize = (bytes: number) => {
  const mb = bytes / 1024 / 1024
  return mb >= 1024 ? `${Number((mb / 1024).toFixed(1))} GB` : `${Math.round(mb)} MB`
}

export const usageText = (used: number, limit: number | null) => (limit === null ? `${used}` : `${used} of ${limit}`)
