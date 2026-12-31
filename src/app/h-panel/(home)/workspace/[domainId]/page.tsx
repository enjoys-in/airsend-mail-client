"use client"

import { useParams } from "next/navigation"
import { CachedApi } from "@/components/h-panel/cached-api"
import type { WorkspaceResponse } from "@/lib/types/workspace.interface"
import { WorkspaceManager } from "./_components/workspace-manager"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { EmptyState, PageHeader, PageShell, Panel } from "@/components/h-panel/kit"

export default function WorkspacePage() {
    const { domainId } = useParams<{ domainId: string }>()
    return (
        <CachedApi url={`/api/v1/admin/workspace/${domainId}`}>
            {(result: WorkspaceResponse) => <WorkspaceView domainId={domainId} result={result} />}
        </CachedApi>
    )
}

function WorkspaceView({ domainId, result }: { domainId: string; result: WorkspaceResponse }) {
        const { workspace, available_accounts } = result
        const org = result as WorkspaceResponse & { managed_by_org?: boolean; org_name?: string | null }

        if (org.managed_by_org) {
            return (
                <PageShell>
                    <PageHeader back={{ href: "/h-panel/workspace", label: "Workspace" }} title="Workspace" />
                    <Panel>
                        <EmptyState
                            title={`Managed by ${org.org_name || "its organization"}`}
                            description="This domain is in an organization, so its workspace members, roles and app access are managed in the Organization section."
                            action={
                                <Button asChild variant="outline" size="sm">
                                    <Link href="/h-panel/org/members">Open Organization</Link>
                                </Button>
                            }
                        />
                    </Panel>
                </PageShell>
            )
        }

        if (!workspace) {
            return (
                <PageShell>
                    <PageHeader back={{ href: "/h-panel/workspace", label: "Workspace" }} title="Workspace" />
                    <Panel>
                        <EmptyState
                            title="Workspace is not enabled for this domain"
                            description="Turn it on in the domain settings, then come back to add members."
                            action={
                                <Button asChild variant="outline" size="sm">
                                    <Link href={`/h-panel/domains/${domainId}`}>Go to domain settings</Link>
                                </Button>
                            }
                        />
                    </Panel>
                </PageShell>
            )
        }

        return (
            <PageShell>
                <PageHeader
                    back={{ href: `/h-panel/domains/${domainId}`, label: "Domain" }}
                    title={workspace.name}
                    description="Manage members and their access scopes."
                />

                <WorkspaceManager
                    domainId={domainId}
                    workspaceName={workspace.name}
                    initialMembers={workspace.members}
                    availableAccounts={available_accounts}
                />
            </PageShell>
        )
}
