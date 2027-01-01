"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useAppSelector } from "@/store/hooks"
import { useCachedQuery, type CachedQueryResult } from "@/hooks/use-cached-query"
import {
  forwardAddressStatus,
  forwardTargetsApi,
  forwardTargetsKey,
  type ForwardAddressStatus,
  type ForwardTargets,
} from "@/lib/api/forward-targets"
import { isEmailAddress } from "./rule-form"

/**
 * The forwarding addresses and their confirmation state, from the shared cache (refreshed on focus: links get clicked
 * elsewhere). enabled false (an organization member, whose admin manages forwarding): not asked.
 */
export function useForwardTargets(enabled = true) {
  const scope = useAppSelector((s) => s.accounts.currAccount?.email)?.trim().toLowerCase()
  return useCachedQuery(enabled && scope ? forwardTargetsKey(scope) : null, forwardTargetsApi.fetcher)
}

const LABELS: Record<ForwardAddressStatus, { text: string; className: string; hint?: string }> = {
  verified: { text: "Verified", className: "border-emerald-500/30 text-emerald-700 dark:text-emerald-400" },
  pre_verified: { text: "Pre-verified", className: "border-emerald-500/30 text-emerald-700 dark:text-emerald-400", hint: "One of your own addresses or mailboxes" },
  pending: { text: "Waiting for confirmation", className: "border-amber-500/30 text-amber-700 dark:text-amber-400", hint: "Not forwarded until the link in the email is clicked" },
  expired: { text: "Link expired", className: "border-destructive/30 text-destructive", hint: "Not forwarded: send a new link" },
  unknown: { text: "Not confirmed yet", className: "text-muted-foreground", hint: "A confirmation link is sent when you save" },
}

/** One forward/redirect address's confirmation state, with "Resend" while it waits or after its link expired. */
export function ForwardTargetBadge({ address, query }: { address: string; query: CachedQueryResult<ForwardTargets | null> }) {
  const [sending, setSending] = useState(false)
  const status = isEmailAddress(address) ? forwardAddressStatus(query.data, address) : null
  if (!status) return null
  const label = LABELS[status]

  const resend = async () => {
    setSending(true)
    try {
      await forwardTargetsApi.resend(address)
      toast.success(`Confirmation link sent to ${address.trim()}`)
      void query.revalidate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send the confirmation again")
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pl-0.5 text-[11px] sm:text-xs text-muted-foreground">
      <Badge variant="outline" className={cn("text-[10px] font-medium", label.className)}>{label.text}</Badge>
      {label.hint && <span>{label.hint}</span>}
      {(status === "pending" || status === "expired") && (
        <Button type="button" variant="link" size="sm" className="h-auto p-0 text-[11px] sm:text-xs" disabled={sending} onClick={resend}>
          {sending ? "Sending…" : "Resend"}
        </Button>
      )}
    </div>
  )
}
