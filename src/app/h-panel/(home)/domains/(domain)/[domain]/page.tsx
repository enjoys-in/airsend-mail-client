"use client"

import { useParams } from "next/navigation"
import { CachedApi } from "@/components/h-panel/cached-api"
import { Pill, PageHeader, PageShell, Section, Stat, StatGrid } from '@/components/h-panel/kit'
import { DOMAIN_STATUS, DomainVerificationResponse } from '@/lib/types/mail.interface'
import moment from 'moment'
import React from 'react'
import VerifyDnsButton from './_components.tsx/verifyDnsButton'
import DomainSkelton from './_components.tsx/domainSkelton'
import { AdditonalForm } from './_components.tsx/additonal-form'
import RecordsTable from './_components.tsx/records-table'
import { WorkspaceToggle } from './_components.tsx/workspace-toggle'
import { WildcardSubdomains } from './_components.tsx/wildcard-subdomains'
import { CatchAllCard } from './_components.tsx/catch-all'
import { DomainTabs } from './_components.tsx/domain-tabs'
import { MailServicesSection } from './_components.tsx/mail-services'
import { withoutOldServiceRecords } from './_components.tsx/mail-service-records'
import { DomainStatusPill } from '../../_components/domain-status'

export default function DNSManager() {
  const { domain } = useParams<{ domain: string }>()
  return (
    <CachedApi url={`/api/v1/admin/domain/${domain}`} loading={<DomainSkelton />} error={() => <DomainSkelton />}>
      {(result: DomainVerificationResponse) => <DomainView result={result} />}
    </CachedApi>
  )
}

function DomainView({ result }: { result: DomainVerificationResponse }) {
  // Does the API have the mail-services endpoint? null while asking. Only a 404 (older API) keeps the old optional
  // MTA-STS / autoconfig records in the DNS table: they point at hosts nothing serves, and the section replaces them.
  const [mailServices, setMailServices] = React.useState<boolean | null>(null)
  const records = result?.records && mailServices !== false ? withoutOldServiceRecords(result.records, result.domain_name) : result?.records

  return (
    <PageShell>
      <PageHeader
        back={{ href: "/h-panel/domains", label: "Domains" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="break-all">{result.domain_name}</span>
            <DomainStatusPill status={result.status} />
          </span>
        }
        description="DNS records and settings for this domain."
        actions={result.status !== DOMAIN_STATUS.VERIFIED ? <VerifyDnsButton id={result.id} /> : undefined}
      />

      <DomainTabs domainId={result.id} active="overview" />

      <div className="space-y-5">
        <StatGrid>
          <Stat label="Created" value={<span className="text-base">{moment(result.created_at).fromNow()}</span>} />
          <Stat label="Status" value={<DomainStatusPill status={result.status} />} />
          <Stat label="Region" value={<span className="text-base">India</span>} />
          <Stat label="DNS provider" value={<span className="text-base">DNS</span>} />
        </StatGrid>

        {result?.records && (
          <Section
            title="DNS records"
            description="The records to publish at your DNS provider. Verify needs MX, SPF, DKIM and DMARC; the optional ones help mail apps and mail in transit."
            actions={<Pill tone="amber">Required</Pill>}
            flush
          >
            <RecordsTable records={records} />
          </Section>
        )}

        <MailServicesSection domainId={result.id} onSupport={setMailServices} />

        <Section title="Additional info" description="List this domain publicly and choose whether it is free or premium.">
          <AdditonalForm domainId={result.id} data={result} />
        </Section>

        <WorkspaceToggle
          domainId={result.id}
          domainName={result.domain_name}
          initialEnabled={result.workspace_enabled ?? false}
          orgName={(result as { org_id?: string | null; org_name?: string | null }).org_id ? ((result as { org_name?: string | null }).org_name || "its organization") : null}
        />

        <CatchAllCard domainId={result.id} />

        <WildcardSubdomains domainId={result.id} />
      </div>
    </PageShell>
  )
}
