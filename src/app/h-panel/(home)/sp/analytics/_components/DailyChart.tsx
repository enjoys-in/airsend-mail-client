"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState, Panel } from "@/components/h-panel/kit"
import { cn } from "@/lib/utils"
import { fmt, localDay, longDay, type DayRow } from "./types"

/** The one colour of these charts: the dashboard's "sent" indigo. One series shows at a time, named in its header. */
const COLOR = "#6366f1"

/** A row per day: its date and the numbers charted. */
type Row = { date: string }

export interface DailySeries<R extends Row = DayRow> {
  key: Exclude<Extract<keyof R, string>, "date">
  label: string
  /** The number on its button (the range's total, or a window's count). */
  value: number
}

const shortDay = (value: string) => localDay(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })

/** A y-axis top a little above the highest value, on a round number. */
function niceMax(dataMax: number) {
  const nice = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000]
  return nice.find((n) => n >= dataMax * 1.2) ?? Math.ceil(dataMax * 1.2)
}

/**
 * One number per day over the chosen range, in the dashboard's chart style (SentReciveChart): a header with the title,
 * what it counts and a button per series (its total), and the chosen series as a line (a trend) or bars (daily counts).
 */
export function DailyChart<R extends Row = DayRow>({
  title,
  description,
  data,
  series,
  kind,
  emptyTitle,
  format = fmt,
}: {
  title: string
  description: React.ReactNode
  data: R[]
  series: DailySeries<R>[]
  kind: "line" | "bar"
  emptyTitle: string
  /** How a value reads (default: a count; storage passes bytes). */
  format?: (n: number) => string
}) {
  const [active, setActive] = React.useState(series[0].key)
  // The same numbers as a table (the chart's accessible view), newest day first
  const [asTable, setAsTable] = React.useState(false)
  const current = series.find((s) => s.key === active) ?? series[0]
  const config = { [current.key]: { label: current.label, color: COLOR } } satisfies ChartConfig
  const num = (row: R) => Number(row[current.key]) || 0
  const empty = data.every((row) => !num(row))
  const counts = format === fmt

  // An array, not a fragment: the chart reads its axes and tooltip from its direct children
  const axes = [
    <CartesianGrid key="grid" vertical={false} strokeDasharray="3 3" className="stroke-border/60" />,
    <YAxis
      key="y"
      tickLine={false}
      axisLine={false}
      tickMargin={8}
      width={counts ? 40 : 64}
      allowDecimals={false}
      domain={counts ? [0, niceMax] : [0, "auto"]}
      tickFormatter={counts ? undefined : (v: number) => format(v)}
    />,
    <XAxis key="x" dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={32} tickFormatter={shortDay} />,
    <ChartTooltip
      key="tooltip"
      cursor={kind === "bar" ? { className: "fill-muted/50" } : true}
      content={
        <ChartTooltipContent
          className="w-[170px]"
          labelFormatter={(value) => longDay(String(value))}
          formatter={counts ? undefined : (value) => (
            <div className="flex flex-1 items-center justify-between leading-none">
              <span className="text-muted-foreground">{current.label}</span>
              <span className="font-mono font-medium tabular-nums text-foreground">{format(Number(value) || 0)}</span>
            </div>
          )}
        />
      }
    />,
  ]

  return (
    <Panel>
      <div className="flex flex-col items-stretch border-b border-border/70 sm:flex-row">
        <div className="flex flex-1 flex-col justify-center gap-0.5 px-5 py-4">
          <h2 className="text-sm font-medium">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        {series.length > 1 && (
          <div className="flex flex-wrap">
            {series.map((s) => (
              <button
                key={s.key}
                type="button"
                data-active={s.key === current.key}
                aria-pressed={s.key === current.key}
                className={cn(
                  "flex flex-1 flex-col justify-center gap-1 border-t border-border/70 px-5 py-3 text-left transition-colors hover:bg-muted/40 sm:min-w-[120px] sm:flex-none sm:border-l sm:border-t-0",
                  "data-[active=true]:bg-muted/50",
                )}
                onClick={() => setActive(s.key)}
              >
                <span className="text-xs text-muted-foreground">{s.label}</span>
                <span className="text-xl font-medium leading-none tabular-nums">{format(s.value)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="px-2 py-4 sm:p-5">
        {!empty && (
          <div className="mb-2 flex justify-end px-3 sm:px-0">
            <button type="button" className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => setAsTable((v) => !v)}>
              {asTable ? "Show chart" : "Show as table"}
            </button>
          </div>
        )}
        {empty ? (
          <EmptyState title={emptyTitle} />
        ) : asTable ? (
          <div className="max-h-[260px] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Day</TableHead>
                  <TableHead className="text-right">{current.label}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...data].reverse().map((row) => (
                  <TableRow key={row.date}>
                    <TableCell>{longDay(row.date)}</TableCell>
                    <TableCell className="text-right tabular-nums">{format(num(row))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <ChartContainer config={config} className="aspect-auto h-[260px] w-full">
            {kind === "line" ? (
              <LineChart accessibilityLayer data={data} margin={{ top: 16, left: 4, right: 12, bottom: 4 }}>
                {axes}
                <Line dataKey={current.key as string} type="monotone" stroke={`var(--color-${current.key})`} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            ) : (
              <BarChart accessibilityLayer data={data} margin={{ top: 16, left: 4, right: 12, bottom: 4 }}>
                {axes}
                <Bar dataKey={current.key as string} fill={`var(--color-${current.key})`} radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            )}
          </ChartContainer>
        )}
      </div>
    </Panel>
  )
}
