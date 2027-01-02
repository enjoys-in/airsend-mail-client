"use client"

import { Clock } from "lucide-react"
import { EmptyState, Section } from "@/components/h-panel/kit"
import { DailyChart, type DailySeries } from "./DailyChart"
import { longDay, type Recorded } from "./types"

/**
 * A DailyChart over a record the API began keeping at a deploy (daily active, storage, deletions). Its days start at
 * since: the days before it are unknown, not zero, so they are left out and the description says where it starts.
 * Nothing recorded yet (since null) shows "Collecting since deploy"; an API without the record (undefined) shows nothing.
 */
export function RecordedChart<R extends { date: string }>({
  title,
  description,
  recorded,
  series,
  kind,
  emptyTitle,
  format,
}: {
  title: string
  description: string
  recorded: Recorded<R> | undefined
  /** The series, given the days shown (from since on), to total them for their buttons. */
  series: (rows: R[]) => DailySeries<R>[]
  kind: "line" | "bar"
  emptyTitle: string
  format?: (n: number) => string
}) {
  if (!recorded) return null
  const since = recorded.since
  if (!since) {
    return (
      <Section title={title} description={description} flush>
        <EmptyState
          icon={Clock}
          title="Collecting since deploy"
          description="This is recorded day by day from the release that added it. The first day shows here tomorrow."
        />
      </Section>
    )
  }
  const rows = (Array.isArray(recorded.series) ? recorded.series : []).filter((row) => row.date >= since)
  return (
    <DailyChart<R>
      kind={kind}
      title={title}
      description={`${description} Recorded since ${longDay(since)}; days before it are not known.`}
      data={rows}
      series={series(rows)}
      emptyTitle={emptyTitle}
      format={format}
    />
  )
}
