"use client"

import { PageHeader, PageShell } from "@/components/h-panel/kit"
import { CachedApi } from "@/components/h-panel/cached-api"
import { DomainList } from "./_components/domain-list"

interface DomainItem {
    id: string
    domain_name: string
    status: string
}

export default function WorkspaceListPage() {
    return (
        <CachedApi url="/api/v1/admin/domains">
            {(domains: DomainItem[]) => (
                <PageShell>
                    <PageHeader title="Workspace" description="Select a domain to manage its workspace members and what each of them can use." />
                    <DomainList domains={domains || []} />
                </PageShell>
            )}
        </CachedApi>
    )
}
