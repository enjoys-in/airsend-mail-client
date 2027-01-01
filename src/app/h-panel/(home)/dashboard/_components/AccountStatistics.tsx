"use client"

import React from "react"
import InfoCard from "./InfoCard"
import { StatGrid, Panel, EmptyState } from "@/components/h-panel/kit"
import { useCachedApi } from "@/hooks/use-cached-api"
import { StatCardSkeleton } from "./CardSkelton"
import type { DashboardFilter } from "./DashboardView"

interface AccountStatisticsResponse {
    totaldomains: string
    activedomains: string
    totalaccounts: string
    activeaccounts: string
}

const AccountStatistics = ({ filter }: { filter: DashboardFilter }) => {
    const { data, error } = useCachedApi<AccountStatisticsResponse>(`/api/v1/admin/analytics${filter.query()}`)
    if (!data) {
        if (error) {
            return (
                <Panel>
                    <EmptyState title="Account statistics are unavailable" description="They could not be loaded right now. Reload the page to try again." />
                </Panel>
            )
        }
        return <StatCardSkeleton />
    }
    return (
        <StatGrid>
            <InfoCard title="Total accounts" icon="users" value={data.totalaccounts} />
            <InfoCard title="Active accounts" icon="userCheck" value={data.activeaccounts} />
            <InfoCard title="Total domains" icon="domains" value={data.totaldomains} />
            <InfoCard title="Active domains" icon="globe" value={data.activedomains} />
        </StatGrid>
    )
}

export default AccountStatistics
