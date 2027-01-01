import { Suspense } from "react"
import { PageShell, RowsSkeleton } from "@/components/h-panel/kit"
import { PlatformAnalytics } from "./_components/PlatformAnalytics"

/** Super admin only: platform-wide numbers across every tenant (active users, growth, mail, top tenants). */
export default function Page() {
  return (
    // PlatformAnalytics reads ?range= (useSearchParams needs a Suspense boundary)
    <Suspense fallback={<PageShell><RowsSkeleton rows={6} /></PageShell>}>
      <PlatformAnalytics />
    </Suspense>
  )
}
