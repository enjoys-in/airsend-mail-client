import React, { Suspense } from "react"
import { StatCardSkeleton } from "./_components/CardSkelton"
import DashboardView from "./_components/DashboardView"
import { PageHeader, PageShell } from "@/components/h-panel/kit"

const page = async () => {
    return (
        <PageShell>
            <PageHeader title="Dashboard" description="Accounts, domains and mail traffic across everything you manage, or one domain." />
            {/* DashboardView reads the filters from the URL (useSearchParams needs a Suspense boundary) */}
            <Suspense fallback={<StatCardSkeleton />}>
                <DashboardView />
            </Suspense>
        </PageShell>
    )

}

export default page
