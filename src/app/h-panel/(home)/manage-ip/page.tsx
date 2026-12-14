import axios from "axios"
import { Lock } from "lucide-react"
import { SomethingWentWrong } from "@/components/common/SomethingWentWrong"
import { EmptyState, PageHeader, PageShell, Section } from "@/components/h-panel/kit"
import serverAxios from "@/lib/api/serverAxios"
import { ApiResponse } from "@/lib/types"
import { ManageIP } from "./_components/ManageIP"

export default async function Page() {
  try {
    const [globalRes, domainRes] = await Promise.all([
      serverAxios.get<ApiResponse<string[]>>("/api/v1/admin/blocked-ips"),
      serverAxios.get<ApiResponse<Record<string, string[]>>>("/api/v1/admin/blocked-ips/domains"),
    ])
    if (!globalRes.data.success || !domainRes.data.success) {
      throw new Error("Failed to fetch blocked IPs")
    }
    return (
      <ManageIP
        globalIPs={globalRes.data.result || []}
        domainIPs={domainRes.data.result || {}}
      />
    )
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 403) {
      return (
        <PageShell>
          <PageHeader
            title="Blocked IPs"
            description="Addresses that can no longer connect to your mail servers."
          />
          <Section flush>
            <EmptyState icon={Lock} title="Super admin only" description="Only the super admin can manage blocked IPs." />
          </Section>
        </PageShell>
      )
    }
    return <SomethingWentWrong />
  }
}
