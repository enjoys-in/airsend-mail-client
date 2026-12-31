"use client"

import * as React from "react"
import { API } from "@/lib/api/handler"
import { useAdminCacheTick } from "@/hooks/use-cached-api"
import { resultList, type DomainOption, type MailboxOption, type OrgOption } from "./types"

/** The tenant's domains, mailboxes and organizations: what a group can be made of. */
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
                setDomains(
                    resultList<{ id: string | number; domain_name: string; status?: string }>(d.data).map((x) => ({
                        id: String(x.id),
                        domain_name: x.domain_name,
                        status: x.status,
                    })),
                )
                setMailboxList(
                    resultList<{ email: string; name?: string | null }>(m.data)
                        .filter((x) => !!x?.email)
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
