"use client"

import axios from "axios"
import { Lock } from "lucide-react"
import { SomethingWentWrong } from "@/components/common/SomethingWentWrong"
import { EmptyState, PageHeader, PageShell, Section } from "@/components/h-panel/kit"
import { CachedApi } from "@/components/h-panel/cached-api"
import { ManageIP } from "./_components/ManageIP"

export default function Page() {
  return (
    <CachedApi
      urls={["/api/v1/admin/blocked-ips", "/api/v1/admin/blocked-ips/domains"]}
      error={(error) =>
        axios.isAxiosError(error) && error.response?.status === 403 ? (
          <PageShell>
            <PageHeader title="Blocked IPs" description="Addresses that can no longer connect to your mail servers." />
            <Section flush>
              <EmptyState icon={Lock} title="Super admin only" description="Only the super admin can manage blocked IPs." />
            </Section>
          </PageShell>
        ) : (
          <SomethingWentWrong />
        )
      }
    >
      {([globalIPs, domainIPs]) => <ManageIP globalIPs={globalIPs || []} domainIPs={domainIPs || {}} />}
    </CachedApi>
  )
}
