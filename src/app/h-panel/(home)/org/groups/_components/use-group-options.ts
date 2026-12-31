"use client"

import * as React from "react"
import { API } from "@/lib/api/handler"
import { useAdminCacheTick } from "@/hooks/use-cached-api"
import { resultList, type DomainOption, type MailboxOption, type OrgOption } from "./types"

/**
 * What a group can be made of: the tenant's domains that are in an organization, the mailboxes on those domains, and
 * the organizations. A domain in no organization (and its mailboxes) has no org access, groups included.
 */
export function useGroupOptions({ mailboxes = true, orgs = true }: { mailboxes?: boolean; orgs?: boolean } = {}) {
    const [domains, setDomains] = React.useState<DomainOption[]>([])
    const [mailboxList, setMailboxList] = React.useState<MailboxOption[]>([])
    const [orgList, setOrgList] = React.useState<OrgOption[]>([])
    const [loading, setLoading] = React.useState(true)

    // Re-read when the background refresh of a stored admin response brings new data
    const cacheTick = useAdminCacheTick()
    React.useEffect(() => {
        let alive = true
        const none = { data: { result: [] } }
        Promise.all([
            API.handleGetAllDomains().catch(() => none),
            mailboxes ? API.handleGetAllUsers().catch(() => none) : Promise.resolve(none),
            orgs ? API.getOrganizations().catch(() => none) : Promise.resolve(none),
        ])
            .then(([d, m, o]) => {
                if (!alive) return
                const orgDomains = resultList<{ id: string | number; domain_name: string; status?: string; current_org_id?: string | number | null }>(d.data)
                    .filter((x) => x.current_org_id != null && x.current_org_id !== "")
                const inOrg = new Set(orgDomains.map((x) => x.domain_name.toLowerCase()))
                setDomains(
                    orgDomains.map((x) => ({
                        id: String(x.id),
                        domain_name: x.domain_name,
                        status: x.status,
                    })),
                )
                setMailboxList(
                    resultList<{ email: string; name?: string | null }>(m.data)
                        .filter((x) => !!x?.email && inOrg.has(x.email.split("@")[1]?.toLowerCase() ?? ""))
                        .map((x) => ({ email: x.email.toLowerCase(), name: x.name ?? null })),
                )
                setOrgList(
                    resultList<{ id: string | number; name?: string; title?: string | null }>(o.data).map((x) => ({
                        id: String(x.id),
                        name: x.name || x.title || String(x.id),
                    })),
                )
            })
            .finally(() => alive && setLoading(false))
        return () => {
            alive = false
        }
    }, [mailboxes, orgs, cacheTick])

    return { domains, mailboxes: mailboxList, orgs: orgList, loading }
}
