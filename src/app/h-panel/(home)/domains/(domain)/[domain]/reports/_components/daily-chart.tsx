"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState, Panel } from "@/components/h-panel/kit"
import { fmt, longDay, pct, shortDay } from "./shared"

const PASS = "#10b981"
const FAIL = "#ef4444"

export interface StackedDay {
    date: string
    /** The green part (passed / successful). */
    good: number
    /** The red part (failed). */
    bad: number
    /** Extra columns of the table view, in order. */
    extra?: { label: string; value: React.ReactNode }[]
}

/** A y-axis top a little above the highest value, on a round number (the analytics charts' rule). */
function niceMax(dataMax: number) {
    const nice = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000]
    return nice.find((n) => n >= dataMax * 1.2) ?? Math.ceil(dataMax * 1.2)
}

/**
 * One stacked bar per day (passed in green, failed in red) in the h-panel analytics chart style: a header with the title
 * and what it counts, the bars, and the same numbers as a table (the chart's accessible view), newest day first.
 */
export function StackedDailyChart({
    title,
    description,
    data,
    goodLabel,
    badLabel,
    emptyTitle,
    actions,
}: {
    title: string
    description: React.ReactNode
    data: StackedDay[]
    goodLabel: string
    badLabel: string
    emptyTitle: string
    actions?: React.ReactNode
}) {
    const [asTable, setAsTable] = React.useState(false)
    const config = { good: { label: goodLabel, color: PASS }, bad: { label: badLabel, color: FAIL } } satisfies ChartConfig
    const empty = data.every((d) => !d.good && !d.bad)
    const extraHeads = data.find((d) => d.extra?.length)?.extra?.map((e) => e.label) ?? []

    return (
        <Panel>
            <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
                <div className="min-w-0">
                    <h2 className="text-sm font-medium">{title}</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
                </div>
                {actions}
            </div>
            <div className="px-2 py-4 sm:p-5">
                {!empty && (
                    <div className="mb-2 flex justify-end px-3 sm:px-0">
                        <button
                            type="button"
                            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                            onClick={() => setAsTable((v) => !v)}
                        >
                            {asTable ? "Show chart" : "Show as table"}
                        </button>
                    </div>
                )}
                {empty ? (
                    <EmptyState title={emptyTitle} />
                ) : asTable ? (
                    <div className="max-h-[280px] overflow-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Day</TableHead>
                                    <TableHead className="text-right">{goodLabel}</TableHead>
                                    <TableHead className="text-right">{badLabel}</TableHead>
                                    <TableHead className="text-right">Rate</TableHead>
                                    {extraHeads.map((h) => (
                                        <TableHead key={h} className="text-right">
                                            {h}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {[...data].reverse().map((row) => (
                                    <TableRow key={row.date}>
                                        <TableCell>{longDay(row.date)}</TableCell>
                                        <TableCell className="text-right tabular-nums">{fmt(row.good)}</TableCell>
                                        <TableCell className="text-right tabular-nums">{fmt(row.bad)}</TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {pct(row.good + row.bad > 0 ? Math.round((row.good / (row.good + row.bad)) * 1000) / 10 : null)}
                                        </TableCell>
                                        {(row.extra ?? []).map((e) => (
                                            <TableCell key={e.label} className="text-right tabular-nums">
                                                {e.value}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                ) : (
                    <ChartContainer config={config} className="aspect-auto h-[260px] w-full">
                        <BarChart accessibilityLayer data={data} margin={{ top: 16, left: 4, right: 12, bottom: 4 }}>
                            <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-border/60" />
                            <YAxis tickLine={false} axisLine={false} tickMargin={8} width={44} allowDecimals={false} domain={[0, niceMax]} />
                            <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={32} tickFormatter={shortDay} />
                            <ChartTooltip
                                cursor={{ className: "fill-muted/50" }}
                                content={<ChartTooltipContent className="w-[190px]" labelFormatter={(value) => longDay(String(value))} />}
                            />
                            <ChartLegend content={<ChartLegendContent />} />
                            <Bar dataKey="good" stackId="day" fill="var(--color-good)" maxBarSize={24} />
                            <Bar dataKey="bad" stackId="day" fill="var(--color-bad)" radius={[4, 4, 0, 0]} maxBarSize={24} />
                        </BarChart>
                    </ChartContainer>
                )}
            </div>
        </Panel>
    )
}
