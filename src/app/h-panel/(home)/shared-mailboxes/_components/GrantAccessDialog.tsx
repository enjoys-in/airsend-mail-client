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
import type { MailboxFolderItem, ScopeType, ShareRole } from "./types"

interface GrantAccessDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    mailboxEmail: string
    folders: MailboxFolderItem[]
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
    submitting,
    onSubmit,
}: GrantAccessDialogProps) {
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
