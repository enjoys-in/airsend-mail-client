import { PageShell, StatGrid } from "@/components/h-panel/kit"
import { Skeleton } from "@/components/ui/skeleton"

export default function ReportsSkeleton() {
  return (
    <PageShell>
      <div className="mb-6 space-y-3">
        <Skeleton className="h-3.5 w-16" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <Skeleton className="mb-6 h-9 w-64" />
      <div className="space-y-5">
        <StatGrid>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </StatGrid>
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    </PageShell>
  )
}
