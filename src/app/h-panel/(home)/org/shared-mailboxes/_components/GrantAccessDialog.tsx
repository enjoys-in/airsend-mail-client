"use client"

import * as React from "react"
import { FolderCheck, Loader2, MailPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { API } from "@/lib/api/handler"
import { ALL_DOMAINS, domainOf, type DomainAccountItem, type DomainItem, type MailboxFolderItem, type ScopeType, type ShareRole } from "./types"

interface GrantAccessDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    mailboxEmail: string
    folders: MailboxFolderItem[]
    /** The organization domains: the mailbox picker filters by all of them or one */
    domains: DomainItem[]
    /** The page's domain filter: the picker starts on it */
    initialDomainId?: string
    submitting: boolean
    onSubmit: (payload: {
        invitee_email: string
        invitee_name?: string
        role: ShareRole
        scope_type: ScopeType
        folder_ids: number[] | null
    }) => Promise<boolean>
}

export function GrantAccessDialog({
    open,
    onOpenChange,
    mailboxEmail,
    folders,
    domains,
    initialDomainId = ALL_DOMAINS,
    submitting,
    onSubmit,
}: GrantAccessDialogProps) {
    // Pick a member from the mailboxes: all organization domains or one; a guest's address is still typed
    const [pickDomainId, setPickDomainId] = React.useState(initialDomainId)
    const [allMailboxes, setAllMailboxes] = React.useState<DomainAccountItem[]>([])
    const [search, setSearch] = React.useState("")
    React.useEffect(() => {
        if (!open) return
        setPickDomainId(initialDomainId)
        let alive = true
        API.handleGetAllUsers()
            .then((res) => {
                if (!alive) return
                const list: DomainAccountItem[] = Array.isArray(res.data?.result) ? res.data.result : []
                setAllMailboxes(list.filter((m) => !!m?.email))
            })
            .catch(() => alive && setAllMailboxes([]))
        return () => {
            alive = false
        }
    }, [open, initialDomainId])
    const pickable = React.useMemo(() => {
        const names = new Set(domains.map((d) => d.domain_name.toLowerCase()))
        const one = domains.find((d) => String(d.id) === pickDomainId)?.domain_name.toLowerCase()
        const q = search.trim().toLowerCase()
        return allMailboxes
            .filter((m) => m.email.toLowerCase() !== mailboxEmail.toLowerCase())
            .filter((m) => (one ? domainOf(m.email) === one : names.has(domainOf(m.email))))
            .filter((m) => !q || m.email.toLowerCase().includes(q) || (m.name ?? "").toLowerCase().includes(q))
            .slice(0, 200)
    }, [allMailboxes, domains, pickDomainId, search, mailboxEmail])
    const [inviteeEmail, setInviteeEmail] = React.useState("")
    const [inviteeName, setInviteeName] = React.useState("")
    const [role, setRole] = React.useState<ShareRole>("send_as")
    const [scopeType, setScopeType] = React.useState<ScopeType>("mailbox")
    const [selectedFolderIds, setSelectedFolderIds] = React.useState<number[]>([])

    const toggleFolder = (id: number) => {
        setSelectedFolderIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!inviteeEmail.trim()) return
        const ok = await onSubmit({
            invitee_email: inviteeEmail.trim(),
            invitee_name: inviteeName.trim() || undefined,
            role,
            scope_type: scopeType,
            folder_ids: scopeType === "folders" ? selectedFolderIds : null,
        })
        if (ok) {
            setInviteeEmail("")
            setInviteeName("")
            setSelectedFolderIds([])
            setScopeType("mailbox")
            setRole("send_as")
            onOpenChange(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="text-base font-medium">Grant Mailbox Access</DialogTitle>
                    <DialogDescription className="text-xs">
                        Add a same-domain member or send a guest invitation for <span className="font-medium text-foreground">{mailboxEmail}</span>.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label>Pick a mailbox</Label>
                        <div className="flex gap-2">
                            <Select value={pickDomainId} onValueChange={setPickDomainId}>
                                <SelectTrigger className="w-44 shrink-0">
                                    <SelectValue placeholder="All domains" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_DOMAINS}>All domains</SelectItem>
                                    {domains.map((d) => (
                                        <SelectItem key={d.id} value={String(d.id)}>
                                            {d.domain_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search mailboxes" />
                        </div>
                        <div className="max-h-40 overflow-y-auto rounded-md border border-border/70">
                            {pickable.length === 0 ? (
                                <p className="px-3 py-2 text-xs text-muted-foreground">No mailboxes{search ? " match" : " on these domains"}.</p>
                            ) : (
                                pickable.map((m) => {
                                    const picked = inviteeEmail.trim().toLowerCase() === m.email.toLowerCase()
                                    return (
                                        <button
                                            key={m.email}
                                            type="button"
                                            onClick={() => {
                                                setInviteeEmail(m.email)
                                                setInviteeName(m.name ?? "")
                                            }}
                                            className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-sm hover:bg-muted/60 ${picked ? "bg-muted" : ""}`}
                                        >
                                            <span className="min-w-0 truncate">{m.name ? `${m.name} ` : ""}<span className="text-muted-foreground">{m.email}</span></span>
                                            {picked && <span className="shrink-0 text-xs text-muted-foreground">Selected</span>}
                                        </button>
                                    )
                                })
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground">Or type an address below (a guest gets an invitation).</p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="share-email">Member or Guest Email</Label>
                            <Input
                                id="share-email"
                                type="email"
                                required
                                value={inviteeEmail}
                                onChange={(e) => setInviteeEmail(e.target.value)}
                                placeholder="alice@company.com"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="share-name">Display Name (optional)</Label>
                            <Input
                                id="share-name"
                                value={inviteeName}
                                onChange={(e) => setInviteeName(e.target.value)}
                                placeholder="Partner Name"
                            />
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label>Permission Role</Label>
                            <Select value={role} onValueChange={(v) => setRole(v as ShareRole)}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="read">Read Only</SelectItem>
                                    <SelectItem value="manage">Read &amp; Manage</SelectItem>
                                    <SelectItem value="send_as">Send As</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Access Scope</Label>
                            <Select value={scopeType} onValueChange={(v) => setScopeType(v as ScopeType)}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="mailbox">Entire Mailbox</SelectItem>
                                    <SelectItem value="folders">Specific Folders</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {scopeType === "folders" && (
                        <div className="space-y-2 rounded-lg border border-border/70 bg-muted/20 p-3">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                                <FolderCheck className="h-3.5 w-3.5" />
                                Select folders ({selectedFolderIds.length} chosen)
                            </div>
                            {folders.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No folders available for this mailbox yet.</p>
                            ) : (
                                <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                                    {folders.map((f) => {
                                        const folderId = Number(f.id)
                                        return (
                                            <label key={f.id} className="flex cursor-pointer items-center gap-2 text-xs">
                                                <Checkbox
                                                    checked={selectedFolderIds.includes(folderId)}
                                                    onCheckedChange={() => toggleFolder(folderId)}
                                                />
                                                <span className="truncate">{f.title || f.path}</span>
                                            </label>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    <DialogFooter>
                        <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={submitting} className="gap-1.5">
                            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MailPlus className="h-3.5 w-3.5" />}
                            Grant Access
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
