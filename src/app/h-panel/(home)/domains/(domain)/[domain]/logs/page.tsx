"use client"

import { useParams } from "next/navigation"
import { CachedApi } from "@/components/h-panel/cached-api"
import { LogViewer } from "./_components/logViewer"
import LogViewerSkeleton from "./loading"

export default function Page() {
  const { domain } = useParams<{ domain: string }>()
  return (
    <CachedApi url={`/api/v1/admin/domain/logs/${domain}`} loading={<LogViewerSkeleton />}>
      {(logs) => <LogViewer logs={logs} domainId={domain} />}
    </CachedApi>
  )
}
