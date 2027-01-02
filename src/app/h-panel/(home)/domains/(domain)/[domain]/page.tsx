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
import { DiagnosticsSummary } from './_components.tsx/dns-diagnostics'
import { AliasOfBanner, DomainAliasesCard, useDomainAliases } from './_components.tsx/domain-aliases'
import { CloudflareDnsCard } from './_components.tsx/cloudflare-dns'
import { BimiCard } from './_components.tsx/bimi'
import { DomainStatusPill } from '../../_components/domain-status'

export default function DNSManager() {
  const { domain } = useParams<{ domain: string }>()
  return (
    // No remount on new data: every write on this page refreshes GET /domain/:id, whose diagnostics carry a fresh
    // checked_at each time, and a remount would throw away what the admin is doing in the tool cards (a Cloudflare
    // preview, a picked logo). The cards that copy the answer into state get their own key below.
    <CachedApi url={`/api/v1/admin/domain/${domain}`} loading={<DomainSkelton />} error={() => <DomainSkelton />} remountOnChange={false}>
      {(result: DomainVerificationResponse) => <DomainView result={result} />}
    </CachedApi>
  )
}

function DomainView({ result }: { result: DomainVerificationResponse }) {
  // Does the API have the mail-services endpoint? null while asking. Only a 404 (older API) keeps the old optional
  // MTA-STS / autoconfig records in the DNS table: they point at hosts nothing serves, and the section replaces them.
  const [mailServices, setMailServices] = React.useState<boolean | null>(null)
  const records = result?.records && mailServices !== false ? withoutOldServiceRecords(result.records, result.domain_name) : result?.records
  const diagnostics = result?.dns_diagnostics
  const aliases = useDomainAliases(result.id)
  const isAlias = aliases.load.kind === "ready" && !!aliases.load.data.alias_of
  // One-click DNS wrote records: the mail-services and BIMI checks look again (Verify runs in the card)
  const [dnsTick, setDnsTick] = React.useState(0)
  const onDnsApplied = React.useCallback(() => setDnsTick((n) => n + 1), [])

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

      <AliasOfBanner load={aliases.load} onChanged={() => void aliases.reload()} />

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
            description={
              diagnostics
                ? <>The records to publish at your DNS provider; Verify needs all four. What to fix is shown under each record{diagnostics.checked_at ? <> (checked {moment(diagnostics.checked_at).fromNow()})</> : null}.</>
                : "The records to publish at your DNS provider. Verify needs MX, SPF, DKIM and DMARC; the optional ones help mail apps and mail in transit."
            }
            actions={<><DiagnosticsSummary result={diagnostics} /><Pill tone="amber">Required</Pill></>}
            flush
          >
            <RecordsTable records={records} diagnostics={diagnostics} />
          </Section>
        )}

        <CloudflareDnsCard domainId={result.id} domainName={result.domain_name} onApplied={onDnsApplied} />

        <MailServicesSection domainId={result.id} onSupport={setMailServices} refreshKey={dnsTick} />

        {!isAlias && (
          <DomainAliasesCard
            load={aliases.load}
            onState={aliases.set}
            onRetry={() => void aliases.reload()}
            inOrganization={!!result.org_id}
          />
        )}

        <BimiCard domainId={result.id} refreshKey={dnsTick} />

        <Section title="Additional info" description="List this domain publicly and choose whether it is free or premium.">
          <AdditonalForm key={`${result.is_public}|${JSON.stringify(result.metadata ?? null)}`} domainId={result.id} data={result} />
        </Section>

        <WorkspaceToggle
          key={`${result.workspace_enabled ?? false}|${result.org_id ?? ""}`}
          domainId={result.id}
          domainName={result.domain_name}
          initialEnabled={result.workspace_enabled ?? false}
          orgName={result.org_id ? (result.org_name || "its organization") : null}
        />

        <CatchAllCard domainId={result.id} />

        <WildcardSubdomains domainId={result.id} />
      </div>
    </PageShell>
  )
}
