import React, { Suspense } from "react"
import { StatCardSkeleton } from "./_components/CardSkelton"
import DashboardView, { DashboardHeader } from "./_components/DashboardView"
import { PageShell } from "@/components/h-panel/kit"

const page = async () => {
    return (
        <PageShell>
            {/* DashboardView reads the filters from the URL (useSearchParams needs a Suspense boundary); it draws the
                header with the filters on the title's row, so the fallback shows the same header without them */}
            <Suspense fallback={<><DashboardHeader /><StatCardSkeleton /></>}>
                <DashboardView />
            </Suspense>
        </PageShell>
    )

}

export default page
