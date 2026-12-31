"use client"

import { OrgSecurityCard } from "./_components/OrgSecurityCard"
import { OrgBookingCard } from "./_components/OrgBookingCard"
import * as React from "react"
import { Building2, ShieldCheck, UserCheck, Users } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/components/ui/use-toast"
import { PageHeader, PageShell, Stat, StatGrid } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { DirectoryUserSheet } from "./_components/DirectoryUserSheet"
import { DirectoryUsersTable } from "./_components/DirectoryUsersTable"
import { EnterpriseAppsTable } from "./_components/EnterpriseAppsTable"
import { APP_META, type AppName, type DirectoryUser, type OrgSummary } from "./_components/types"
import { useAdminCacheTick } from "@/hooks/use-cached-api"

export default function DirectoryAndAppsPage() {
    const { toast } = useToast()
    const [originFilter, setOriginFilter] = React.useState<string>("all")
    const [users, setUsers] = React.useState<DirectoryUser[]>([])
    const [loadingUsers, setLoadingUsers] = React.useState(true)
    const [savingKey, setSavingKey] = React.useState<string | null>(null)
    const [selectedUserId, setSelectedUserId] = React.useState<string | null>(null)

    const [orgs, setOrgs] = React.useState<OrgSummary[]>([])
    const [selectedOrgId, setSelectedOrgId] = React.useState<string>("")
    const [orgApps, setOrgApps] = React.useState<Record<string, boolean>>({})
    const [loadingOrgApps, setLoadingOrgApps] = React.useState(false)

    const loadUsers = React.useCallback(async () => {
        setLoadingUsers(true)
        try {
            const { data } = await API.adminListDirectoryUsers(originFilter)
            // Org section: only mailboxes whose domain is in an organization (the API leaves the others out too)
            setUsers((Array.isArray(data?.result) ? (data.result as DirectoryUser[]) : []).filter((u) => u.org_id != null && String(u.org_id) !== ""))
        } catch (err: any) {
            toast({ title: "Failed to load directory", description: err?.message, variant: "destructive" })
        } finally {
            setLoadingUsers(false)
        }
    }, [originFilter, toast])

    // Re-read when the background refresh of a stored admin response brings new data
    const cacheTick = useAdminCacheTick()
    React.useEffect(() => {
        loadUsers()
    }, [loadUsers, cacheTick])

    React.useEffect(() => {
        API.getOrganizations()
            .then((res: any) => {
                const list: OrgSummary[] = Array.isArray(res?.data?.result) ? res.data.result : []
                setOrgs(list)
                if (list.length > 0) setSelectedOrgId((prev) => prev || String(list[0].id))
            })
            .catch(() => {})
    }, [cacheTick])

    React.useEffect(() => {
        if (!selectedOrgId) return
        setLoadingOrgApps(true)
        API.adminGetOrgApps(selectedOrgId)
            .then((res) => {
                setOrgApps(res.data?.result?.apps || {})
            })
            .catch(() => {})
            .finally(() => setLoadingOrgApps(false))
    }, [selectedOrgId])

    const handleUserAppRole = React.useCallback(
        async (userId: string, app: AppName, value: string) => {
            setSavingKey(`${userId}:${app}`)
            try {
                const { data } = await API.adminUpdateDirectoryUserApps(userId, { [app]: value })
                if (!data?.success) throw new Error(data?.message || "Failed to update app permission")
                setUsers((prev) =>
                    prev.map((u) => (u.id === userId ? { ...u, apps: data.result?.apps ?? u.apps } : u)),
                )
                toast({ title: `${APP_META[app].label} permission updated` })
            } catch (err: any) {
                toast({
                    title: "Update failed",
                    description: err?.response?.data?.message || err?.message,
                    variant: "destructive",
                })
            } finally {
                setSavingKey(null)
            }
        },
        [toast],
    )

    const handleUserSecurityPolicy = React.useCallback(
        async (
            userId: string,
            patch: { change_on_first_login?: boolean; passkey_enabled?: boolean; mfa_enforced?: boolean },
        ) => {
            setSavingKey(`${userId}:security`)
            try {
                const { data } = await API.adminUpdateDirectoryUserSecurity(userId, patch)
                if (!data?.success) throw new Error(data?.message || "Failed to update security policy")
                setUsers((prev) =>
                    prev.map((u) =>
                        u.id === userId ? { ...u, security_policy: data.result?.security_policy ?? u.security_policy } : u,
                    ),
                )
                toast({ title: "Sign-in policy updated" })
            } catch (err: any) {
                toast({
                    title: "Update failed",
                    description: err?.response?.data?.message || err?.message,
                    variant: "destructive",
                })
            } finally {
                setSavingKey(null)
            }
        },
        [toast],
    )

    const handleToggleOrgApp = React.useCallback(
        async (app: AppName, enabled: boolean) => {
            if (!selectedOrgId) return
            try {
                const { data } = await API.adminUpdateOrgApps(selectedOrgId, { [app]: enabled })
                if (!data?.success) throw new Error(data?.message)
                setOrgApps(data.result?.apps || {})
                toast({ title: `${APP_META[app].label} ${enabled ? "enabled" : "disabled"} for organization` })
                loadUsers()
            } catch (err: any) {
                toast({
                    title: "Update failed",
                    description: err?.response?.data?.message || err?.message,
                    variant: "destructive",
                })
            }
        },
        [selectedOrgId, toast, loadUsers],
    )

    const stats = React.useMemo(() => {
        const internal = users.filter((u) => (u.account_origin || "internal") === "internal").length
        const externalOrGuest = users.length - internal
        return {
            total: users.length,
            internal,
            externalOrGuest,
            orgs: orgs.length,
        }
    }, [users, orgs.length])

    const selectedUser = React.useMemo(
        () => (selectedUserId ? users.find((u) => u.id === selectedUserId) ?? null : null),
        [users, selectedUserId],
    )

    return (
        <PageShell>
            <PageHeader
                title="Directory & App Permissions"
                description="Active directory of internal accounts and external guests. Click any user to manage application access and sign-in policies."
            />

            <div className="space-y-5">
                <StatGrid>
                    <Stat label="Accounts" value={stats.total} loading={loadingUsers} icon={Users} />
                    <Stat label="Internal users" value={stats.internal} loading={loadingUsers} icon={UserCheck} />
                    <Stat label="External & guests" value={stats.externalOrGuest} loading={loadingUsers} icon={ShieldCheck} />
                    <Stat label="Organizations" value={stats.orgs} icon={Building2} />
                </StatGrid>

                <Tabs defaultValue="users" className="space-y-4">
                    <TabsList>
                        <TabsTrigger value="users">Users &amp; Guests</TabsTrigger>
                        <TabsTrigger value="org-apps">Enterprise Apps</TabsTrigger>
                    </TabsList>

                    <TabsContent value="users" className="mt-0">
                        <DirectoryUsersTable
                            users={users}
                            loading={loadingUsers}
                            originFilter={originFilter}
                            onOriginFilterChange={setOriginFilter}
                            onSelectUser={(u) => setSelectedUserId(u.id)}
                            onRefresh={loadUsers}
                        />
                    </TabsContent>

                    <TabsContent value="org-apps" className="mt-0 space-y-4">
                        {selectedOrgId && (
                            <>
                                <OrgSecurityCard orgId={selectedOrgId} orgName={orgs.find((o) => String(o.id) === String(selectedOrgId))?.name} />
                                <OrgBookingCard orgId={selectedOrgId} orgName={orgs.find((o) => String(o.id) === String(selectedOrgId))?.name} />
                            </>
                        )}
                        <EnterpriseAppsTable
                            orgs={orgs}
                            selectedOrgId={selectedOrgId}
                            onSelectOrgId={setSelectedOrgId}
                            orgApps={orgApps}
                            loading={loadingOrgApps}
                            onToggleApp={handleToggleOrgApp}
                        />
                    </TabsContent>
                </Tabs>
            </div>

            <DirectoryUserSheet
                user={selectedUser}
                savingKey={savingKey}
                onOpenChange={(open) => {
                    if (!open) setSelectedUserId(null)
                }}
                onUpdateAppRole={handleUserAppRole}
                onUpdateSecurityPolicy={handleUserSecurityPolicy}
            />
        </PageShell>
    )
}
