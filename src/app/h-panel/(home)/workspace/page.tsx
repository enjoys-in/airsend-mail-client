"use client"

import { PageHeader, PageShell } from "@/components/h-panel/kit"
import { CachedApi } from "@/components/h-panel/cached-api"
import { DomainList } from "./_components/domain-list"

interface DomainItem {
    id: string
    domain_name: string
    status: string
    org_id?: string | null
    workspace_enabled?: boolean
}

export default function WorkspaceListPage() {
    return (
        <CachedApi url="/api/v1/admin/domains">
            {(domains: DomainItem[]) => (
                <PageShell>
                    <PageHeader
                        title="Workspace"
                        description="Domains outside an organization: select one to manage its workspace members and what each of them can use. A domain in an organization has its workspace managed in Organization."
                    />
                    <DomainList domains={(domains || []).filter((d) => !d.org_id)} />
                </PageShell>
            )}
        </CachedApi>
    )
}
