"use client"

import * as React from "react"
import { Inbox, Plus, Search, Trash2, Users } from "lucide-react"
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
import { Input } from "@/components/ui/input"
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
import { EmptyState, Initials, Pill, RowsSkeleton, Section } from "@/components/h-panel/kit"
import type { DomainAccountItem, SharedMailboxItem } from "./types"

type MailboxFilter = "all" | "shared" | "user"

interface UnifiedMailboxRow {
    email: string
    name: string
    kind: "shared" | "user"
    memberCount?: number
    pendingInvites?: number
}

interface MailboxesTableProps {
    sharedMailboxes: SharedMailboxItem[]
    domainAccounts: DomainAccountItem[]
    activeMailboxEmail: string
    loading: boolean
    onSelectMailbox: (email: string) => void
    onDeleteSharedMailbox: (email: string) => Promise<void>
    onOpenCreateDialog: () => void
}

export function MailboxesTable({
    sharedMailboxes,
    domainAccounts,
    activeMailboxEmail,
    loading,
    onSelectMailbox,
    onDeleteSharedMailbox,
    onOpenCreateDialog,
}: MailboxesTableProps) {
    const [searchQuery, setSearchQuery] = React.useState("")
    const [kindFilter, setKindFilter] = React.useState<MailboxFilter>("all")
    const [deleteTarget, setDeleteTarget] = React.useState<string | null>(null)

    const allRows = React.useMemo<UnifiedMailboxRow[]>(() => {
        const sharedSet = new Set(sharedMailboxes.map((m) => m.email.toLowerCase()))
        const rows: UnifiedMailboxRow[] = sharedMailboxes.map((m) => ({
            email: m.email,
            name: m.name || m.email.split("@")[0],
            kind: "shared",
            memberCount: m.member_count ?? 0,
            pendingInvites: m.pending_invites ?? 0,
        }))
        for (const acc of domainAccounts) {
            if (sharedSet.has(acc.email.toLowerCase())) continue
            rows.push({
                email: acc.email,
                name: acc.name || acc.email.split("@")[0],
                kind: "user",
            })
        }
        return rows
    }, [sharedMailboxes, domainAccounts])

    const filteredRows = React.useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        return allRows.filter((row) => {
            if (kindFilter !== "all" && row.kind !== kindFilter) return false
            if (!q) return true
            return row.email.toLowerCase().includes(q) || row.name.toLowerCase().includes(q)
        })
    }, [allRows, kindFilter, searchQuery])

    return (
        <>
            <Section
                flush
                title="Mailboxes"
                description={`Select any shared or user mailbox to inspect and edit its delegated members (${filteredRows.length} of ${allRows.length} shown)`}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-52 sm:w-64">
                            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search mailbox..."
                                className="h-9 pl-8 text-sm"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                        <Select value={kindFilter} onValueChange={(v) => setKindFilter(v as MailboxFilter)}>
                            <SelectTrigger className="h-9 w-44 text-sm">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All mailboxes ({allRows.length})</SelectItem>
                                <SelectItem value="shared">Dedicated shared ({sharedMailboxes.length})</SelectItem>
                                <SelectItem value="user">User mailboxes</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                }
            >
                {loading ? (
                    <RowsSkeleton rows={5} />
                ) : filteredRows.length === 0 ? (
                    <EmptyState
                        icon={Inbox}
                        title={allRows.length === 0 ? "No mailboxes yet" : "No mailboxes match your search"}
                        description={
                            allRows.length === 0
                                ? "Create your first dedicated shared mailbox or choose a domain with existing accounts."
                                : "Try a different keyword or switch the mailbox type filter."
                        }
                        action={
                            allRows.length === 0 ? (
                                <Button type="button" size="sm" className="gap-1.5" onClick={onOpenCreateDialog}>
                                    <Plus className="h-4 w-4" />
                                    New shared mailbox
                                </Button>
                            ) : undefined
                        }
                    />
                ) : (
                    <div className="max-h-[340px] overflow-auto">
                        <Table>
                            <TableHeader className="sticky top-0 z-10 bg-card">
                                <TableRow className="hover:bg-transparent">
                                    <TableHead className="pl-5">Mailbox</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Members</TableHead>
                                    <TableHead>Pending Invites</TableHead>
                                    <TableHead className="pr-5 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredRows.map((row) => {
                                    const isSelected = activeMailboxEmail === row.email
                                    return (
                                        <TableRow
                                            key={row.email}
                                            data-state={isSelected ? "selected" : undefined}
                                            className={`cursor-pointer ${isSelected ? "bg-muted/60" : ""}`}
                                            onClick={() => onSelectMailbox(row.email)}
                                        >
                                            <TableCell className="pl-5">
                                                <div className="flex items-center gap-3">
                                                    <Initials text={row.name || row.email} />
                                                    <div className="min-w-0">
                                                        <div className="truncate text-sm font-medium">{row.name}</div>
                                                        <div className="truncate text-xs text-muted-foreground">{row.email}</div>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Pill tone={row.kind === "shared" ? "blue" : "neutral"}>
                                                    {row.kind === "shared" ? "Shared mailbox" : "User mailbox"}
                                                </Pill>
                                            </TableCell>
                                            <TableCell className="text-sm tabular-nums text-muted-foreground">
                                                {row.kind === "shared" ? row.memberCount ?? 0 : "—"}
                                            </TableCell>
                                            <TableCell className="text-sm tabular-nums text-muted-foreground">
                                                {row.kind === "shared" ? row.pendingInvites ?? 0 : "—"}
                                            </TableCell>
                                            <TableCell className="pr-5 text-right">
                                                <div className="inline-flex items-center justify-end gap-1">
                                                    <Button
                                                        type="button"
                                                        variant={isSelected ? "secondary" : "ghost"}
                                                        size="sm"
                                                        className="h-8 gap-1.5 text-xs"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            onSelectMailbox(row.email)
                                                        }}
                                                    >
                                                        <Users className="h-3.5 w-3.5" />
                                                        {isSelected ? "Selected" : "Delegation"}
                                                    </Button>
                                                    {row.kind === "shared" && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-8 w-8 text-muted-foreground hover:text-red-600 dark:hover:text-red-400"
                                                            aria-label={`Delete ${row.email}`}
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                setDeleteTarget(row.email)
                                                            }}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </Section>

            <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete shared mailbox?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This permanently deletes <span className="font-medium text-foreground">{deleteTarget}</span> and revokes all delegated access and pending invitations.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-600 text-white hover:bg-red-700"
                            onClick={async () => {
                                if (!deleteTarget) return
                                const target = deleteTarget
                                setDeleteTarget(null)
                                await onDeleteSharedMailbox(target)
                            }}
                        >
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}
