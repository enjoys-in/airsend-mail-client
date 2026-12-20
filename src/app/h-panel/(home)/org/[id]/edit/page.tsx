"use client"

import { useParams } from "next/navigation"
import { CachedApi } from "@/components/h-panel/cached-api"
import { OrganizationForm } from "../../_components/organization-form"
import { OrgPage, PageHeader } from "../../_components/kit"

/** Edit form: loaded network-first so it never opens on a stale copy (the stored one is used only if the API fails). */
export default function EditOrganizationPage() {
    const { id } = useParams<{ id: string }>()
    const render = (org: any) => (
        <OrgPage narrow>
            <PageHeader
                back={{ href: "/h-panel/org", label: "Organizations" }}
                title={org?.name ? `Edit ${org.name}` : "Edit organization"}
                description="Update the brand, change the linked domains and the contact details."
            />
            <OrganizationForm mode="edit" initialData={org} />
        </OrgPage>
    )
    return (
        <CachedApi url={`/api/v1/admin/organization/${id}`} policy="network-first" remountOnChange={false} error={() => render(null)}>
            {(org) => render(org)}
        </CachedApi>
    )
}
