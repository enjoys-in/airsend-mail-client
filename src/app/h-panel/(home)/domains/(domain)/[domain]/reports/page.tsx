"use client"

import { useParams } from "next/navigation"
import { CachedApi } from "@/components/h-panel/cached-api"
import { PageHeader, PageShell } from "@/components/h-panel/kit"
import type { DomainVerificationResponse } from "@/lib/types/mail.interface"
import { DomainTabs } from "../_components.tsx/domain-tabs"
import { DomainStatusPill } from "../../../_components/domain-status"
import { ReportsDashboard } from "./_components/reports-dashboard"
import ReportsSkeleton from "./loading"

/**
 * Domain > Reports: the DMARC aggregate and TLS reports receivers sent to AirSend about this domain (airsend-api
 * docs/dmarc-reports.md). The domain itself (GET /domain/:id) gives its name and the staged DMARC plan of its DNS
 * diagnostics, shown next to the policy readiness.
 */
export default function DomainReportsPage() {
  const { domain } = useParams<{ domain: string }>()
  return (
    <CachedApi url={`/api/v1/admin/domain/${domain}`} loading={<ReportsSkeleton />} remountOnChange={false}>
      {(result: DomainVerificationResponse) => (
        <PageShell>
          <PageHeader
            back={{ href: "/h-panel/domains", label: "Domains" }}
            title={
              <span className="flex flex-wrap items-center gap-3">
                <span className="break-all">{result.domain_name}</span>
                <DomainStatusPill status={result.status} />
              </span>
            }
            description="Who sends mail as this domain, how much of it passes DMARC, and whether mail to it arrives encrypted."
          />
          <DomainTabs domainId={result.id} active="reports" />
          <ReportsDashboard domainId={result.id} diagnostics={result.dns_diagnostics} />
        </PageShell>
      )}
    </CachedApi>
  )
}
