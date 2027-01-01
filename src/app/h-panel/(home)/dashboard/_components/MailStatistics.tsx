"use client"

import React from "react"
import InfoCard, { type InfoCardIcon } from "./InfoCard"
import { useCachedApi } from "@/hooks/use-cached-api"
import { StatCardSkeleton } from "./CardSkelton"
import { sentenceCase } from "change-case"
import { StatGrid, Panel, EmptyState } from "@/components/h-panel/kit"
import type { DashboardFilter } from "./DashboardView"

export type MailStatisticsResponse = Root2[]

export interface Root2 {
    status: "received" | "bounced" | "failed" | "sent" | "delivered" | "undelivered"
    total: number
}
const getIcon = (status: string): InfoCardIcon => {
    switch (status) {
        case "received":
            return "mailCheck"
        case "bounced":
            return "alert"
        case "failed":
            return "failed"
        default:
            return "mail"
    }
}
const MailStatistics = ({ filter }: { filter: DashboardFilter }) => {
    const { data, error } = useCachedApi<MailStatisticsResponse>(`/api/v1/admin/statistics${filter.query({ range: filter.range })}`)
    if (!data) {
        if (error) {
            return (
                <Panel>
                    <EmptyState title="Mail statistics are unavailable" description="They could not be loaded right now. Reload the page to try again." />
                </Panel>
            )
        }
        return <StatCardSkeleton />
    }
    if (!data.length || data.every((item) => !item.total)) {
        return (
            <Panel>
                <EmptyState title={`No mail ${filter.rangeLabel}`} description="Totals appear here once mail is sent or received." />
            </Panel>
        )
    }
    return (
        <StatGrid>
            {data.map((item: Root2) => (
                <InfoCard key={item.status} title={`Mail ${sentenceCase(item.status).toLowerCase()}`} icon={getIcon(item.status)} value={item.total.toString()} />
            ))}
        </StatGrid>
    )
}

export default MailStatistics
