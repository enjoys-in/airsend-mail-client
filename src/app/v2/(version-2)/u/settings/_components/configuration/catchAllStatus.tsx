"use client"

import { Inbox } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAppSelector } from "@/store/hooks"
import { useCachedQuery } from "@/hooks/use-cached-query"
import { catchAllApi, catchAllKey } from "@/lib/api/catch-all"
import { Switch } from "@/components/ui/switch"
import { useState } from "react"
import { toast } from "sonner"
import { useFeatureAccess } from "@/hooks/use-feature-access"

/**
 * The domain's catch-all as this mailbox sees it. The domain's admin sets it in the admin panel; the switch shows only
 * when the API allows the owner's own change (can_set: an organization mailbox whose admin set catch_all_allowed).
 * An organization member sees this card only then (Email config leaves it out otherwise).
 */
export function CatchAllStatusCard() {
  const { isRestrictedSettings: orgManaged } = useFeatureAccess()
  const scope = useAppSelector((s) => s.accounts.currAccount?.email)?.trim().toLowerCase()
  const query = useCachedQuery(scope ? catchAllKey(scope) : null, catchAllApi.fetcher, { revalidateOnFocus: false })
  const status = query.data
  const [saving, setSaving] = useState(false)

  /** Allowed by the organization admin (can_set): this mailbox receives the catch-all mail, or stops. */
  const setOwn = async (enabled: boolean) => {
    setSaving(true)
    try {
      await catchAllApi.set(enabled)
      toast.success(enabled ? "This mailbox now receives mail sent to unknown addresses" : "Catch-all is off")
      await query.revalidate()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || "Could not change the catch-all")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="rounded-2xl border-border/70 bg-card/70 shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Inbox className="size-4 text-muted-foreground" />
          <CardTitle className="text-base sm:text-lg">Catch-all</CardTitle>
          {status && (
            <Badge variant={status.enabled ? "default" : "outline"} className="text-[10px]">
              {status.enabled ? "On" : "Off"}
            </Badge>
          )}
        </div>
        <CardDescription className="text-xs sm:text-sm">
          Mail sent to an address on your domain that has no mailbox can go to one mailbox instead of bouncing.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-xs sm:text-sm">
        {status ? (
          <>
            {!status.enabled ? (
              <p className="text-muted-foreground">
                Catch-all is off for <span className="font-medium text-foreground">{status.domain}</span>: mail to unknown addresses is returned to the sender.
              </p>
            ) : status.is_this_mailbox ? (
              <p>
                This mailbox receives all mail sent to unknown addresses on <span className="font-medium">{status.domain}</span>. Your rules run on
                that mail too.
              </p>
            ) : (
              <p className="text-muted-foreground">
                Mail to unknown addresses on <span className="font-medium text-foreground">{status.domain}</span> goes to{" "}
                <span className="font-medium text-foreground">{status.mailbox}</span>.
              </p>
            )}
            {status.can_set && (!status.enabled || status.is_this_mailbox) ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 px-3 py-2">
                <span className="text-xs sm:text-sm">Receive mail sent to unknown addresses here</span>
                <Switch checked={status.is_this_mailbox} disabled={saving} onCheckedChange={(v) => void setOwn(v)} />
              </div>
            ) : (
              <p className="text-[11px] sm:text-xs text-muted-foreground">
                {orgManaged
                  ? "Your organization admin sets the catch-all for this domain."
                  : "Your domain's admin turns this on or off and picks the mailbox."}
              </p>
            )}
          </>
        ) : query.error ? (
          <div className="space-y-2">
            <p className="text-muted-foreground">Could not load the catch-all setting.</p>
            <Button variant="outline" size="sm" className="h-8 rounded-xl text-xs" onClick={() => void query.revalidate()}>Try again</Button>
          </div>
        ) : (
          <Skeleton className="h-10 w-full rounded-xl" />
        )}
      </CardContent>
    </Card>
  )
}
