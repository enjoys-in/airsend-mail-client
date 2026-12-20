"use client"

import React from "react"
import { SentReciveChart } from "./SentReciveChart"
import { useCachedApi } from "@/hooks/use-cached-api"
import { ChartSkeleton } from "./CardSkelton"

const ChartsComponent = () => {
    const { data, error } = useCachedApi<any>("/api/v1/admin/charts-data")
    if (!data) return error ? null : <ChartSkeleton />
    return <SentReciveChart chartData={data} />
}

export default ChartsComponent
