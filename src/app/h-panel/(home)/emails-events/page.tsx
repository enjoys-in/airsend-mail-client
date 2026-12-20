"use client"

import { CachedApi } from "@/components/h-panel/cached-api"
import { MailEventsLogs } from "./_components/MailEventLogs"
import Loading from "./loading"

export default function EmailDashboard() {
  return (
    <CachedApi url="/api/v1/admin/mail-events" loading={<Loading />}>
      {(data) => <MailEventsLogs data={data} />}
    </CachedApi>
  )
}
