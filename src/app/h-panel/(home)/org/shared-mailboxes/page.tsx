"use client"

import * as React from "react"
import { Inbox, MailCheck, Plus, RefreshCw, UserCheck, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { PageHeader, PageShell, Stat, StatGrid } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { CreateSharedMailboxDialog } from "./_components/CreateSharedMailboxDialog"
import { DelegationTable } from "./_components/DelegationTable"
import { GrantAccessDialog } from "./_components/GrantAccessDialog"
import { MailboxesTable } from "./_components/MailboxesTable"
import type {
    DomainAccountItem,
    DomainItem,
    MailboxFolderItem,
    MailboxInvitationItem,
    MailboxShareItem,
    ScopeType,
    ShareRole,
    SharedMailboxItem,
} from "./_components/types"
import { useAdminCacheTick } from "@/hooks/use-cached-api"

export default function SharedMailboxesAdminPage() {
    const { toast } = useToast()

    const [domains, setDomains] = React.useState<DomainItem[]>([])
    const [selectedDomainId, setSelectedDomainId] = React.useState<string>("")
    const [sharedMailboxes, setSharedMailboxes] = React.useState<SharedMailboxItem[]>([])
    const [domainAccounts, setDomainAccounts] = React.useState<DomainAccountItem[]>([])
    const [loading, setLoading] = React.useState(true)

    const [createOpen, setCreateOpen] = React.useState(false)
    const [creating, setCreating] = React.useState(false)

    const [activeMailboxEmail, setActiveMailboxEmail] = React.useState<string>("")
    const [folders, setFolders] = React.useState<MailboxFolderItem[]>([])
    const [shares, setShares] = React.useState<MailboxShareItem[]>([])
    const [invitations, setInvitations] = React.useState<MailboxInvitationItem[]>([])
    const [sharesLoading, setSharesLoading] = React.useState(false)

    const [grantOpen, setGrantOpen] = React.useState(false)
    const [submittingShare, setSubmittingShare] = React.useState(false)

    const selectedDomain = React.useMemo(
        () => domains.find((d) => String(d.id) === String(selectedDomainId)),
        [domains, selectedDomainId],
    )

    const loadInitial = React.useCallback(async () => {
        setLoading(true)
        try {
            const [domRes, smRes] = await Promise.all([
                API.handleGetAllDomains(),
                API.adminListSharedMailboxes(),
            ])
            const domList: DomainItem[] = Array.isArray(domRes.data?.result) ? domRes.data.result : []
            setDomains(domList)
            if (domList.length > 0) {
                setSelectedDomainId((prev) => prev || String(domList[0].id))
            }

            const smList: SharedMailboxItem[] = Array.isArray(smRes.data?.result) ? smRes.data.result : []
            setSharedMailboxes(smList)
            if (smList.length > 0) {
                setActiveMailboxEmail((prev) => prev || smList[0].email)
            }
        } catch (err: any) {
            toast({ title: "Failed to load shared mailboxes", description: err?.message, variant: "destructive" })
        } finally {
            setLoading(false)
        }
    }, [toast])

    // Re-read when the background refresh of a stored admin response brings new data
    const cacheTick = useAdminCacheTick()
    React.useEffect(() => {
        loadInitial()
    }, [loadInitial, cacheTick])

    React.useEffect(() => {
        if (!selectedDomain?.domain_name) return
        API.handleGetAllAccounts(selectedDomain.domain_name)
            .then((res) => {
                setDomainAccounts(Array.isArray(res.data?.result) ? res.data.result : [])
            })
            .catch(() => setDomainAccounts([]))
    }, [selectedDomain?.domain_name, cacheTick])

    const loadSharesFor = React.useCallback(async (email: string) => {
        if (!email) return
        setSharesLoading(true)
        try {
            const [shRes, flRes] = await Promise.all([
                API.adminListMailboxShares(email),
                API.adminGetMailboxFolders(email),
            ])
            if (shRes.data?.success && shRes.data.result) {
                setShares(Array.isArray(shRes.data.result.shares) ? shRes.data.result.shares : [])
                setInvitations(Array.isArray(shRes.data.result.invitations) ? shRes.data.result.invitations : [])
            } else {
                setShares([])
                setInvitations([])
            }
            setFolders(Array.isArray(flRes.data?.result) ? flRes.data.result : [])
        } catch {
            setShares([])
            setInvitations([])
            setFolders([])
        } finally {
            setSharesLoading(false)
        }
    }, [])

    React.useEffect(() => {
        if (activeMailboxEmail) {
            loadSharesFor(activeMailboxEmail)
        } else {
            setShares([])
            setInvitations([])
            setFolders([])
        }
    }, [activeMailboxEmail, loadSharesFor, cacheTick])

    const handleCreateSharedMailbox = React.useCallback(
        async ({ localPart, displayName }: { localPart: string; displayName: string }) => {
            if (!selectedDomain?.domain_name || !localPart) return false
            const email = localPart.includes("@")
                ? localPart.toLowerCase()
                : `${localPart.toLowerCase()}@${selectedDomain.domain_name}`

            setCreating(true)
            try {
                const { data } = await API.adminCreateSharedMailbox({
                    email,
                    name: displayName,
                    domain_id: String(selectedDomain.id),
                })
                if (!data?.success) throw new Error(data?.message || "Failed to create shared mailbox")
                toast({ title: "Shared mailbox created", description: email })
                setActiveMailboxEmail(email)
                await loadInitial()
                return true
            } catch (err: any) {
                toast({
                    title: "Error",
                    description: err?.response?.data?.message || err?.message,
                    variant: "destructive",
                })
                return false
            } finally {
                setCreating(false)
            }
        },
        [selectedDomain, toast, loadInitial],
    )

    const handleDeleteSharedMailbox = React.useCallback(
        async (email: string) => {
            try {
                const { data } = await API.adminDeleteSharedMailbox(email)
                if (!data?.success) throw new Error(data?.message)
                toast({ title: "Shared mailbox deleted", description: email })
                setActiveMailboxEmail((prev) => (prev === email ? "" : prev))
                await loadInitial()
            } catch (err: any) {
                toast({
                    title: "Error",
                    description: err?.response?.data?.message || err?.message,
                    variant: "destructive",
                })
            }
        },
        [toast, loadInitial],
    )

    const handleGrantAccess = React.useCallback(
        async (payload: {
            invitee_email: string
            invitee_name?: string
            role: ShareRole
            scope_type: ScopeType
            folder_ids: number[] | null
        }) => {
            if (!activeMailboxEmail) return false
            if (payload.scope_type === "folders" && (!payload.folder_ids || payload.folder_ids.length === 0)) {
                toast({ title: "Select folders", description: "Choose at least one folder.", variant: "destructive" })
                return false
            }
            setSubmittingShare(true)
            try {
                const { data } = await API.adminAddMailboxShare(activeMailboxEmail, payload)
                if (!data?.success) throw new Error(data?.message || "Failed to grant access")
                toast({
                    title: data.result?.mode === "invited" ? "Guest invitation sent" : "Member access granted",
                    description: payload.invitee_email,
                })
                await Promise.all([loadSharesFor(activeMailboxEmail), loadInitial()])
                return true
            } catch (err: any) {
                toast({
                    title: "Error",
                    description: err?.response?.data?.message || err?.message,
                    variant: "destructive",
                })
                return false
            } finally {
                setSubmittingShare(false)
            }
        },
        [activeMailboxEmail, toast, loadSharesFor, loadInitial],
    )

    const handleUpdateShareRole = React.useCallback(
        async (shareId: string | number, nextRole: ShareRole) => {
            try {
                const { data } = await API.adminUpdateMailboxShare(String(shareId), { role: nextRole })
                if (data && !data.success) throw new Error(data.message)
                toast({ title: "Permission updated" })
                if (activeMailboxEmail) await loadSharesFor(activeMailboxEmail)
            } catch (err: any) {
                toast({
                    title: "Update failed",
                    description: err?.response?.data?.message || err?.message,
                    variant: "destructive",
                })
            }
        },
        [activeMailboxEmail, loadSharesFor, toast],
    )

    const handleRemoveShare = React.useCallback(
        async (shareId: string | number) => {
            try {
                const { data } = await API.adminRemoveMailboxShare(String(shareId))
                if (data && !data.success) throw new Error(data.message)
                toast({ title: "Member removed" })
                await Promise.all([
                    activeMailboxEmail ? loadSharesFor(activeMailboxEmail) : Promise.resolve(),
                    loadInitial(),
                ])
            } catch (err: any) {
                toast({
                    title: "Error",
                    description: err?.response?.data?.message || err?.message,
                    variant: "destructive",
                })
            }
        },
        [activeMailboxEmail, loadSharesFor, loadInitial, toast],
    )

    const handleRevokeInvitation = React.useCallback(
        async (invId: string | number) => {
            try {
                const { data } = await API.adminRevokeShareInvitation(String(invId))
                if (data && !data.success) throw new Error(data.message)
                toast({ title: "Invitation revoked" })
                await Promise.all([
                    activeMailboxEmail ? loadSharesFor(activeMailboxEmail) : Promise.resolve(),
                    loadInitial(),
                ])
            } catch (err: any) {
                toast({
                    title: "Error",
                    description: err?.response?.data?.message || err?.message,
                    variant: "destructive",
                })
            }
        },
        [activeMailboxEmail, loadSharesFor, loadInitial, toast],
    )

    const totalAssigned = React.useMemo(
        () => sharedMailboxes.reduce((sum, m) => sum + (m.member_count ?? 0), 0),
        [sharedMailboxes],
    )
    const totalPending = React.useMemo(
        () => sharedMailboxes.reduce((sum, m) => sum + (m.pending_invites ?? 0), 0),
        [sharedMailboxes],
    )

    return (
        <PageShell>
            <PageHeader
                title="Shared Mailboxes"
                description="Exchange-style shared mailboxes (no standalone login) and mailbox or folder delegation for domain users and guests."
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {domains.length > 0 && (
                            <Select value={selectedDomainId} onValueChange={setSelectedDomainId}>
                                <SelectTrigger className="h-9 w-52 text-sm">
                                    <SelectValue placeholder="Select domain" />
                                </SelectTrigger>
                                <SelectContent>
                                    {domains.map((d) => (
                                        <SelectItem key={d.id} value={String(d.id)}>
                                            {d.domain_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-9 gap-1.5"
                            onClick={() => {
                                loadInitial()
                                if (activeMailboxEmail) loadSharesFor(activeMailboxEmail)
                            }}
                            disabled={loading}
                        >
                            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                            Refresh
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            className="h-9 gap-1.5"
                            disabled={!selectedDomain}
                            onClick={() => setCreateOpen(true)}
                        >
                            <Plus className="h-4 w-4" />
                            New shared mailbox
                        </Button>
                    </div>
                }
            />

            <div className="space-y-5">
                <StatGrid>
                    <Stat label="Shared mailboxes" value={sharedMailboxes.length} loading={loading} icon={Inbox} />
                    <Stat label="Domain mailboxes" value={domainAccounts.length} icon={MailCheck} />
                    <Stat label="Delegated members" value={totalAssigned} loading={loading} icon={Users} />
                    <Stat label="Pending invites" value={totalPending} loading={loading} icon={UserCheck} />
                </StatGrid>

                <MailboxesTable
                    sharedMailboxes={sharedMailboxes}
                    domainAccounts={domainAccounts}
                    activeMailboxEmail={activeMailboxEmail}
                    loading={loading}
                    onSelectMailbox={setActiveMailboxEmail}
                    onDeleteSharedMailbox={handleDeleteSharedMailbox}
                    onOpenCreateDialog={() => setCreateOpen(true)}
                />

                <DelegationTable
                    activeMailboxEmail={activeMailboxEmail}
                    shares={shares}
                    invitations={invitations}
                    loading={sharesLoading}
                    onOpenGrantDialog={() => setGrantOpen(true)}
                    onUpdateShareRole={handleUpdateShareRole}
                    onRemoveShare={handleRemoveShare}
                    onRevokeInvitation={handleRevokeInvitation}
                />
            </div>

            <CreateSharedMailboxDialog
                open={createOpen}
                onOpenChange={setCreateOpen}
                selectedDomain={selectedDomain}
                creating={creating}
                onSubmit={handleCreateSharedMailbox}
            />

            <GrantAccessDialog
                open={grantOpen}
                onOpenChange={setGrantOpen}
                mailboxEmail={activeMailboxEmail}
                folders={folders}
                submitting={submittingShare}
                onSubmit={handleGrantAccess}
            />
        </PageShell>
    )
}
