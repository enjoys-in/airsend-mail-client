"use client"

import axios from "axios"
import { Lock } from "lucide-react"
import { SomethingWentWrong } from "@/components/common/SomethingWentWrong"
import { EmptyState, PageHeader, PageShell, Section } from "@/components/h-panel/kit"
import { CachedApi } from "@/components/h-panel/cached-api"
import { CorsOrigin, CorsOrigins } from "./_components/CorsOrigins"

export default function Page() {
  return (
    <CachedApi
      url="/api/v1/admin/cors-origins"
      error={(error) =>
        axios.isAxiosError(error) && error.response?.status === 403 ? (
          <PageShell>
            <PageHeader title="Allowed origins" description="Websites that may call the workspace server from a browser." />
            <Section flush>
              <EmptyState icon={Lock} title="Super admin only" description="Only the super admin can manage allowed origins." />
            </Section>
          </PageShell>
        ) : (
          <SomethingWentWrong />
        )
      }
    >
      {(origins: CorsOrigin[]) => <CorsOrigins initial={origins || []} />}
    </CachedApi>
  )
}
