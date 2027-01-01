"use client"

import { useState } from "react"
import { format } from "date-fns"
import { Palmtree } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useAppSelector } from "@/store/hooks"
import { useSettingsStore } from "@/store/settings"
import { useCachedQuery } from "@/hooks/use-cached-query"
import { vacationApi, vacationKey } from "@/lib/api/vacation"
import { vacationDay } from "@/lib/vacation-dates"
import { useRouter } from "next/navigation"
import { useFeatureAccess } from "@/hooks/use-feature-access"

/** "Vacation reply is on" above the mail list while the responder is answering, with a quick "Turn off". */
export function VacationBanner() {
  const scope = useAppSelector((s) => s.accounts.currAccount?.email)?.trim().toLowerCase()
  const setActiveItem = useSettingsStore((s) => s.setActiveItem)
  const router = useRouter()
  // An organization member's vacation reply is their admin's and not in their settings: the banner says it is on,
  // without Edit or Turn off (the API refuses their change)
  const { isRestrictedSettings } = useFeatureAccess()
  // The mail template remounts on every folder change: a copy up to 5 minutes old isn't re-asked then. A window can
  // open or close while the page is open, so it's also re-asked every 10 minutes (and on focus).
  const query = useCachedQuery(scope ? vacationKey(scope) : null, vacationApi.fetcher, {
    staleTime: 5 * 60_000,
    refreshInterval: 10 * 60_000,
  })
  const [busy, setBusy] = useState(false)
  const state = query.data
  if (!state?.active) return null

  const until = vacationDay(state.endDate)
  const turnOff = async () => {
    setBusy(true)
    try {
      await query.mutate(await vacationApi.save({ enabled: false }))
      toast.success("Vacation reply turned off")
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Could not turn off the vacation reply")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      role="status"
      className="mx-2 sm:mx-3 mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs sm:text-sm text-amber-900 dark:text-amber-200"
    >
      <Palmtree className="size-4 shrink-0" />
      <span className="flex-1 min-w-0">
        Your vacation reply is on{until ? ` until ${format(until, "PPP")}` : ""}. Senders get your away message.
        {isRestrictedSettings ? " Your organization admin manages it." : ""}
      </span>
      {!isRestrictedSettings && (
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 rounded-lg text-xs hover:bg-amber-500/15"
            onClick={() => {
              setActiveItem("email-config")
              router.push("/v2/u/settings#email-config")
            }}
          >
            Edit
          </Button>
          <Button type="button" size="sm" variant="outline" className="h-7 rounded-lg text-xs" disabled={busy} onClick={turnOff}>
            {busy ? "Turning off…" : "Turn off"}
          </Button>
        </div>
      )}
    </div>
  )
}
