"use client"

import * as React from "react"
import Link from "next/link"
import { AlertTriangle, Building2, Globe, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { useAdminCacheTick } from "@/hooks/use-cached-api"
import { EmptyState, OrgPage, PageHeader, Panel } from "../_components/kit"
import type { IOrganization } from "../_lib/types"
import { AddressSection } from "./_components/address-section"
import { BrandingEditor } from "./_components/branding-editor"
import { rememberWebDomainSupported } from "./_lib/use-web-domain-supported"
import type { Branding, WebDomainState } from "./_lib/types"

type Load = { kind: "loading" } | { kind: "unsupported" } | { kind: "error"; message: string } | { kind: "ready"; data: WebDomainState }

const errorMessage = (error: any, fallback: string) => error?.response?.data?.message || error?.message || fallback

/**
 * Organization > Webmail address: the organization's own webmail host name (CNAME to custom.airsend.in, HTTPS issued
 * on the first visit) and its sign-in page look. An API without these endpoints (404) shows nothing to set up.
 */
export default function WebAddressPage() {
    const { toast } = useToast()
    const [orgs, setOrgs] = React.useState<IOrganization[] | null>(null)
    const [orgId, setOrgId] = React.useState("")
    const [load, setLoad] = React.useState<Load>({ kind: "loading" })
    const [busy, setBusy] = React.useState<"save" | "verify" | "remove" | null>(null)

    const cacheTick = useAdminCacheTick()
    React.useEffect(() => {
        API.getOrganizations()
            .then((res: any) => {
                const list: IOrganization[] = Array.isArray(res?.data?.result) ? res.data.result : Array.isArray(res?.data) ? res.data : []
                setOrgs(list)
                setOrgId((prev) => (prev && list.some((o) => String(o.id) === prev) ? prev : list[0] ? String(list[0].id) : ""))
            })
            .catch(() => setOrgs((prev) => prev ?? []))
    }, [cacheTick])

    const fetchState = React.useCallback(async (id: string) => {
        setLoad({ kind: "loading" })
        try {
            const data = await API.adminGetOrgWebDomain(id)
            rememberWebDomainSupported(true)
            setLoad({ kind: "ready", data })
        } catch (error: any) {
            if (error?.response?.status === 404) {
                rememberWebDomainSupported(false)
                setLoad({ kind: "unsupported" })
            } else {
                setLoad({ kind: "error", message: errorMessage(error, "Could not load the webmail address") })
            }
        }
    }, [])

    React.useEffect(() => {
        if (orgId) void fetchState(orgId)
    }, [orgId, fetchState])

    const org = orgs?.find((o) => String(o.id) === orgId)
    const setData = (data: WebDomainState) => setLoad({ kind: "ready", data })

    const save = async (hostname: string) => {
        setBusy("save")
        try {
            const data = await API.adminSetOrgWebDomain(orgId, hostname)
            setData(data)
            toast({ title: "Address saved", description: `Now add the DNS record for ${data.hostname ?? hostname}.` })
            return true
        } catch (error: any) {
            toast({ title: "Could not save the address", description: errorMessage(error, "Try again."), variant: "destructive" })
            return false
        } finally {
            setBusy(null)
        }
    }

    const verify = async () => {
        setBusy("verify")
        try {
            const data = await API.adminVerifyOrgWebDomain(orgId)
            setData(data)
            if (data.status === "active") toast({ title: "DNS is right", description: `${data.hostname} is ready to open.` })
            else toast({ title: data.status === "error" ? "The DNS record isn't right yet" : "Not there yet", description: data.dns.message ?? "The CNAME record wasn't found yet." })
        } catch (error: any) {
            // The API checks at most once per 10 seconds per organization
            if (error?.response?.status === 429) toast({ title: "Checked a moment ago", description: "Try again in a few seconds." })
            else toast({ title: "Could not check DNS", description: errorMessage(error, "Try again."), variant: "destructive" })
        } finally {
            setBusy(null)
        }
    }

    const remove = async () => {
        setBusy("remove")
        try {
            await API.adminRemoveOrgWebDomain(orgId)
            toast({ title: "Address removed" })
            void fetchState(orgId)
            return true
        } catch (error: any) {
            toast({ title: "Could not remove the address", description: errorMessage(error, "Try again."), variant: "destructive" })
            return false
        } finally {
            setBusy(null)
        }
    }

    const onBrandingSaved = (branding: Branding) => setLoad((l) => (l.kind === "ready" ? { kind: "ready", data: { ...l.data, branding } } : l))

    return (
        <OrgPage>
            <PageHeader
                title="Webmail address"
                description="Your own address for AirSend webmail, with your logo and colours on the sign-in page."
                actions={
                    orgs && orgs.length > 1 ? (
                        <Select value={orgId} onValueChange={setOrgId} disabled={busy !== null}>
                            <SelectTrigger className="w-56" aria-label="Organization">
                                <SelectValue placeholder="Choose an organization" />
                            </SelectTrigger>
                            <SelectContent>
                                {orgs.map((o) => (
                                    <SelectItem key={o.id} value={String(o.id)}>
                                        {o.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    ) : null
                }
            />

            {orgs && orgs.length === 0 ? (
                <Panel>
                    <EmptyState
                        icon={Building2}
                        title="No organization yet"
                        description="A webmail address belongs to an organization. Create one and verify its domain first."
                        action={
                            <Button asChild size="sm">
                                <Link href="/h-panel/org/create">Create organization</Link>
                            </Button>
                        }
                    />
                </Panel>
            ) : load.kind === "unsupported" ? (
                <Panel>
                    <EmptyState icon={Globe} title="Not available yet" description="Custom webmail addresses aren't available on this server yet." />
                </Panel>
            ) : load.kind === "error" ? (
                <Panel>
                    <EmptyState
                        icon={AlertTriangle}
                        title="Could not load the webmail address"
                        description={load.message}
                        action={
                            <Button variant="outline" size="sm" onClick={() => orgId && void fetchState(orgId)}>
                                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                                Try again
                            </Button>
                        }
                    />
                </Panel>
            ) : load.kind === "loading" || !orgs ? (
                <div className="space-y-5">
                    <Skeleton className="h-48 w-full rounded-xl" />
                    <Skeleton className="h-96 w-full rounded-xl" />
                </div>
            ) : (
                <div className="space-y-5">
                    <AddressSection key={`address-${orgId}`} state={load.data} busy={busy} onSave={save} onVerify={() => void verify()} onRemove={remove} />
                    <BrandingEditor key={`branding-${orgId}`} orgId={orgId} orgName={org?.name ?? ""} state={load.data} onSaved={onBrandingSaved} />
                </div>
            )}
        </OrgPage>
    )
}
