"use client"

import Link from "next/link"
import { Panel } from "@/components/h-panel/kit"
import { formatBytes } from "@/lib/utils"
import { usageText, type AdminPlan } from "./use-plan"

/** The admin's plan and what is used of it. */
export function PlanUsage({ plan }: { plan: AdminPlan }) {
  const { limits, usage } = plan
  const rows = [
    ["Domains", usageText(usage.domains, limits.domains)],
    ["Mailboxes", usageText(usage.mailboxes, limits.mailboxes)],
    ["Storage per mailbox", formatBytes(limits.mailbox_size)],
    ["Emails a day per mailbox", limits.emails_per_day.toLocaleString()],
  ]
  return (
    <Panel className="p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{plan.name} plan</h2>
        <Link href="/pricing" className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
          Compare plans
        </Link>
      </div>
      <dl className="mt-3 space-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}
