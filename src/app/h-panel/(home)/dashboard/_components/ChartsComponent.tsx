"use client"

import React from "react"
import { SentReciveChart } from "./SentReciveChart"
import { useCachedApi } from "@/hooks/use-cached-api"
import { ChartSkeleton } from "./CardSkelton"
import type { DashboardFilter } from "./DashboardView"

const ChartsComponent = ({ filter }: { filter: DashboardFilter }) => {
    const { data, error } = useCachedApi<any>(`/api/v1/admin/charts-data${filter.query({ range: filter.range })}`)
    if (!data) return error ? null : <ChartSkeleton />
    return <SentReciveChart chartData={data} periodLabel={filter.rangeLabel} />
}

export default ChartsComponent
