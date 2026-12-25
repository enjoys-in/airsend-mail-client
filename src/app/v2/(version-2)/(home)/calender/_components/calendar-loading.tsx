import { Loader2 } from "lucide-react"

/**
 * "Loading calendar…" in the main event area (not the sidebar's small calendar), while the page settles and the
 * calendar's code loads, so the page never pops in from blank.
 */
export function CalendarLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-[calc(100svh-3.5rem)] w-full flex-1 flex-col items-center justify-center gap-3 text-muted-foreground md:h-[calc(100svh-3rem)]"
    >
      <Loader2 className="size-6 animate-spin" />
      <p className="text-sm">Loading calendar…</p>
    </div>
  )
}

/** A small "Loading calendar…" over the event grid while events load and none are stored yet. */
export function CalendarEventsLoading() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center">
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 rounded-full border bg-background/95 px-3 py-1.5 text-sm text-muted-foreground shadow-sm"
      >
        <Loader2 className="size-4 animate-spin" />
        Loading calendar…
      </div>
    </div>
  )
}
