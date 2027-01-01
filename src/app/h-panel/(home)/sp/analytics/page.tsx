import { Suspense } from "react"
import { Panel, PageShell, RowsSkeleton } from "@/components/h-panel/kit"
import { AnalyticsHeader, PlatformAnalytics } from "./_components/PlatformAnalytics"

/** Super admin only: platform-wide numbers across every tenant (active users, growth, mail, top tenants). */
export default function Page() {
  return (
    // PlatformAnalytics reads ?range= (useSearchParams needs a Suspense boundary); it draws the header with the range
    // filter on the title's row, so the fallback shows the same header without it and the title does not jump
    <Suspense fallback={<PageShell><AnalyticsHeader /><Panel><RowsSkeleton rows={6} /></Panel></PageShell>}>
      <PlatformAnalytics />
    </Suspense>
  )
}
