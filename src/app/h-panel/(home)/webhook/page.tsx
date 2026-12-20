"use client"

import { SomethingWentWrong } from "@/components/common/SomethingWentWrong"
import { PageShell, Panel, RowsSkeleton } from "@/components/h-panel/kit"
import { useCachedApis } from "@/hooks/use-cached-api"
import { Webhooks } from "./_components/Webhooks"
import { WebhookEndpoint, WebhookEventsMeta } from "./_components/types"

export default function Page() {
  const { results, error, isLoading } = useCachedApis<[WebhookEndpoint[], WebhookEventsMeta, { email: string }[]]>([
    "/api/v1/admin/webhooks",
    "/api/v1/admin/webhooks/events",
    "/api/v1/admin/users",
  ])
  const [hooks, meta, users] = results
  if (hooks === undefined || meta === undefined) {
    if (error && !isLoading) return <SomethingWentWrong />
    return (
      <PageShell>
        <Panel><RowsSkeleton rows={6} /></Panel>
      </PageShell>
    )
  }
  // the mailbox list is optional (the picker falls back to the mailboxes that already have webhooks)
  const accounts = (users ?? []).map((u) => u.email).sort()
  // no remount on refresh: Webhooks syncs its list from `initial`, so open dialogs (a new secret) stay open
  return <Webhooks initial={hooks ?? []} meta={meta} accounts={accounts} />
}
