"use client"

import * as React from "react"
import { Copy, Inbox, MailPlus, Trash2, Users } from "lucide-react"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { useToast } from "@/components/ui/use-toast"
import { EmptyState, Initials, Pill, RowsSkeleton, Section } from "@/components/h-panel/kit"
import {
    ROLE_LABELS,
    ROLE_TONE,
    type MailboxInvitationItem,
    type MailboxShareItem,
    type ShareRole,
} from "./types"

interface DelegationTableProps {
    activeMailboxEmail: string
    shares: MailboxShareItem[]
    invitations: MailboxInvitationItem[]
    loading: boolean
    onOpenGrantDialog: () => void
    onUpdateShareRole: (shareId: string | number, role: ShareRole) => Promise<void>
    onRemoveShare: (shareId: string | number) => Promise<void>
    onRevokeInvitation: (invId: string | number) => Promise<void>
}

export function DelegationTable({
    activeMailboxEmail,
    shares,
    invitations,
    loading,
    onOpenGrantDialog,
    onUpdateShareRole,
    onRemoveShare,
    onRevokeInvitation,
}: DelegationTableProps) {
    const { toast } = useToast()
    const [revokeTarget, setRevokeTarget] = React.useState<{
        kind: "share" | "invite"
        id: string | number
        label: string
    } | null>(null)

    return (
        <>
            <Section
                flush
                title={activeMailboxEmail ? `Delegation & Access — ${activeMailboxEmail}` : "Delegation & Access"}
                description="Manage Read Only, Read & Manage, and Send As permissions for internal members and external guests."
                actions={
                    activeMailboxEmail ? (
                        <Button type="button" size="sm" className="gap-1.5" onClick={onOpenGrantDialog}>
                            <MailPlus className="h-4 w-4" />
                            Grant access
                        </Button>
                    ) : undefined
                }
            >
                {!activeMailboxEmail ? (
                    <EmptyState
                        icon={Inbox}
                        title="No mailbox selected"
                        description="Pick a shared or user mailbox from the table above to view or assign delegated access."
                    />
                ) : loading ? (
                    <RowsSkeleton rows={4} />
                ) : shares.length === 0 && invitations.length === 0 ? (
                    <EmptyState
                        icon={Users}
                        title="No members assigned yet"
                        description={`Grant access to ${activeMailboxEmail} for same-domain users or send a guest invitation.`}
                        action={
                            <Button type="button" size="sm" className="gap-1.5" onClick={onOpenGrantDialog}>
                                <MailPlus className="h-4 w-4" />
                                Grant access
                            </Button>
                        }
                    />
                ) : (
                    <div className="max-h-[380px] overflow-auto">
                        <Table>
                            <TableHeader className="sticky top-0 z-10 bg-card">
                                <TableRow className="hover:bg-transparent">
                                    <TableHead className="pl-5">Member / Invitee</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Scope</TableHead>
                                    <TableHead>Permission</TableHead>
                                    <TableHead className="pr-5 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {shares.map((s) => {
                                    const displayEmail = s.external_email || s.member_email
                                    const displayName = s.member_name || displayEmail.split("@")[0]
                                    const isGuest = s.account_origin === "guest"
                                    return (
                                        <TableRow key={`share-${s.id}`}>
                                            <TableCell className="pl-5">
                                                <div className="flex items-center gap-3">
                                                    <Initials text={displayName} />
                                                    <div className="min-w-0">
                                                        <div className="truncate text-sm font-medium">{displayName}</div>
                                                        <div className="truncate text-xs text-muted-foreground">{displayEmail}</div>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Pill tone={isGuest ? "violet" : "blue"}>
                                                    {isGuest ? "Guest" : "Internal"}
                                                </Pill>
                                            </TableCell>
                                            <TableCell className="text-sm text-muted-foreground">
                                                {s.scope_type === "folders"
                                                    ? `${s.folder_ids?.length || 0} folder(s)`
                                                    : "Entire mailbox"}
                                            </TableCell>
                                            <TableCell>
                                                <Select
                                                    value={s.role}
                                                    onValueChange={(v) => onUpdateShareRole(s.id, v as ShareRole)}
                                                >
                                                    <SelectTrigger className="h-8 w-36 text-xs">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="read">Read Only</SelectItem>
                                                        <SelectItem value="manage">Read &amp; Manage</SelectItem>
                                                        <SelectItem value="send_as">Send As</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </TableCell>
                                            <TableCell className="pr-5 text-right">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-muted-foreground hover:text-red-600 dark:hover:text-red-400"
                                                    aria-label={`Remove ${displayEmail}`}
                                                    onClick={() =>
                                                        setRevokeTarget({
                                                            kind: "share",
                                                            id: s.id,
                                                            label: displayEmail,
                                                        })
                                                    }
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })}

                                {invitations.map((inv) => (
                                    <TableRow key={`inv-${inv.id}`}>
                                        <TableCell className="pl-5">
                                            <div className="flex items-center gap-3">
                                                <Initials text={inv.invitee_email} />
                                                <div className="min-w-0">
                                                    <div className="truncate text-sm font-medium">{inv.invitee_email}</div>
                                                    <div className="text-xs text-muted-foreground">Awaiting guest acceptance</div>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Pill tone="amber">Pending invite</Pill>
                                        </TableCell>
                                        <TableCell className="text-sm text-muted-foreground">
                                            {inv.scope_type === "folders" ? "Selected folders" : "Entire mailbox"}
                                        </TableCell>
                                        <TableCell>
                                            <Pill tone={ROLE_TONE[inv.role] ?? "neutral"}>
                                                {ROLE_LABELS[inv.role] ?? inv.role}
                                            </Pill>
                                        </TableCell>
                                        <TableCell className="pr-5 text-right">
                                            <div className="inline-flex items-center justify-end gap-1">
                                                {inv.accept_url && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-8 gap-1.5 text-xs"
                                                        onClick={() => {
                                                            navigator.clipboard.writeText(inv.accept_url || "")
                                                            toast({ title: "Invite link copied" })
                                                        }}
                                                    >
                                                        <Copy className="h-3.5 w-3.5" />
                                                        Copy link
                                                    </Button>
                                                )}
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-8 text-xs text-muted-foreground hover:text-red-600 dark:hover:text-red-400"
                                                    onClick={() =>
                                                        setRevokeTarget({
                                                            kind: "invite",
                                                            id: inv.id,
                                                            label: inv.invitee_email,
                                                        })
                                                    }
                                                >
                                                    Revoke
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </Section>

            <AlertDialog open={Boolean(revokeTarget)} onOpenChange={(open) => !open && setRevokeTarget(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {revokeTarget?.kind === "invite" ? "Revoke guest invitation?" : "Remove member access?"}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            <span className="font-medium text-foreground">{revokeTarget?.label}</span> will immediately lose delegated access to{" "}
                            <span className="font-medium text-foreground">{activeMailboxEmail}</span>.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-600 text-white hover:bg-red-700"
                            onClick={async () => {
                                if (!revokeTarget) return
                                const target = revokeTarget
                                setRevokeTarget(null)
                                if (target.kind === "invite") {
                                    await onRevokeInvitation(target.id)
                                } else {
                                    await onRemoveShare(target.id)
                                }
                            }}
                        >
                            {revokeTarget?.kind === "invite" ? "Revoke" : "Remove"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}
