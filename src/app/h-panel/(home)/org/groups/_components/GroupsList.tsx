"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { EyeOff, MoreHorizontal, Pencil, PauseCircle, PlayCircle, Plus, RefreshCw, Search, Trash2, UsersRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/components/ui/use-toast"
import { EmptyState, Initials, PageHeader, PageShell, Pill, RowsSkeleton, Section } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { DeleteGroupDialog } from "./DeleteGroupDialog"
import { useGroupOptions } from "./use-group-options"
import { SENDERS, errorMessage, kindLabel, resultList, type Group } from "./types"

/**
 * h-panel /groups: the tenant's distribution groups (team@domain). Mail to a group goes to each member's own mailbox,
 * and members only see the group address. A row opens the group; its ⋯ menu turns it off or on, or deletes it.
 */
export function GroupsList() {
    const { toast } = useToast()
    const router = useRouter()
    const { domains } = useGroupOptions({ mailboxes: false, orgs: false })
    const [groups, setGroups] = React.useState<Group[]>([])
    const [loading, setLoading] = React.useState(true)
    const [failed, setFailed] = React.useState<string | null>(null)
    const [search, setSearch] = React.useState("")
    const [deleting, setDeleting] = React.useState<Group | null>(null)
    const [toggling, setToggling] = React.useState<string | null>(null)

    const load = React.useCallback(async () => {
        setLoading(true)
        try {
            const { data } = await API.adminListGroups()
            setGroups(resultList<Group>(data))
            setFailed(null)
        } catch (err) {
            setFailed(errorMessage(err, "Try again in a moment."))
        } finally {
            setLoading(false)
        }
    }, [])

    React.useEffect(() => {
        load()
    }, [load])

    const toggle = async (group: Group) => {
        setToggling(group.id)
        try {
            const { data } = await API.adminUpdateGroup(group.id, { enabled: !group.enabled })
            const next = (data as { result?: Group })?.result
            setGroups((list) => list.map((g) => (g.id === group.id ? { ...g, ...(next ?? {}), enabled: next?.enabled ?? !group.enabled } : g)))
            toast({ title: group.enabled ? "Group turned off" : "Group turned on", description: group.address })
        } catch (err) {
            toast({ title: "Could not update the group", description: errorMessage(err, "Try again."), variant: "destructive" })
        } finally {
            setToggling(null)
        }
    }

    const q = search.trim().toLowerCase()
    const shown = q
        ? groups.filter((g) => g.name.toLowerCase().includes(q) || g.address.toLowerCase().includes(q) || (g.description ?? "").toLowerCase().includes(q))
        : groups

    return (
        <PageShell>
            <PageHeader
                title="Groups"
                description="One address, like team@yourdomain.com, that delivers to every member's own mailbox."
                actions={
                    <>
                        <Button variant="outline" size="sm" className="h-9 gap-1.5" onClick={load} disabled={loading}>
                            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                            Refresh
                        </Button>
                        <Button size="sm" className="h-9 gap-1.5" asChild>
                            <Link href="/h-panel/org/groups/new">
                                <Plus className="h-4 w-4" />
                                New group
                            </Link>
                        </Button>
                    </>
                }
            />

            <Section
                flush
                title="All groups"
                description={
                    <span className="inline-flex items-center gap-1.5">
                        <EyeOff className="h-3.5 w-3.5" />
                        Members only see the group address, never each other.
                    </span>
                }
                actions={
                    groups.length > 0 ? (
                        <div className="relative w-52 sm:w-64">
                            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input placeholder="Search groups" className="h-9 pl-8 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} />
                        </div>
                    ) : undefined
                }
            >
                {failed ? (
                    <EmptyState title="Could not load the groups" description={failed} action={<Button size="sm" variant="outline" onClick={load}>Try again</Button>} />
                ) : loading && groups.length === 0 ? (
                    <RowsSkeleton rows={5} />
                ) : groups.length === 0 ? (
                    <EmptyState
                        icon={UsersRound}
                        title="No groups yet"
                        description="Create an address like team@ or hr@. Mail sent to it goes to each member's own mailbox, and they only see the group address. Pick the members, or include everyone in an organization or domain."
                        action={
                            <Button size="sm" className="gap-1.5" asChild>
                                <Link href="/h-panel/org/groups/new">
                                    <Plus className="h-4 w-4" />
                                    New group
                                </Link>
                            </Button>
                        }
                    />
                ) : shown.length === 0 ? (
                    <EmptyState icon={Search} title="No group matches" description="Try another name or address." />
                ) : (
                    <div className="overflow-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="hover:bg-transparent">
                                    <TableHead className="pl-5">Group</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Members</TableHead>
                                    <TableHead>Who can send</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="w-12 pr-5"><span className="sr-only">Actions</span></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody className={loading ? "opacity-60" : undefined}>
                                {shown.map((group) => (
                                    <TableRow key={group.id} className="cursor-pointer" onClick={() => router.push(`/h-panel/org/groups/${group.id}`)}>
                                        <TableCell className="pl-5">
                                            <Link href={`/h-panel/org/groups/${group.id}`} className="flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
                                                <Initials text={group.name || group.address} />
                                                <div className="min-w-0">
                                                    <div className="truncate text-sm font-medium">{group.name || group.address}</div>
                                                    <div className="truncate text-xs text-muted-foreground">{group.address}</div>
                                                </div>
                                            </Link>
                                        </TableCell>
                                        <TableCell>
                                            <Pill tone={group.kind === "dynamic" ? "violet" : "neutral"}>{kindLabel(group, domains)}</Pill>
                                        </TableCell>
                                        <TableCell className="text-sm tabular-nums text-muted-foreground">{group.members_count}</TableCell>
                                        <TableCell className="text-sm text-muted-foreground">{SENDERS[group.allow_senders]?.label ?? group.allow_senders}</TableCell>
                                        <TableCell>
                                            <Pill tone={group.enabled ? "green" : "neutral"}>{group.enabled ? "On" : "Off"}</Pill>
                                        </TableCell>
                                        <TableCell className="pr-5" onClick={(e) => e.stopPropagation()}>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="sm" className="h-7 px-2" aria-label={`Actions for ${group.address}`} disabled={toggling === group.id}>
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onClick={() => router.push(`/h-panel/org/groups/${group.id}`)}>
                                                        <Pencil className="mr-2 h-4 w-4" /> Edit
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => toggle(group)}>
                                                        {group.enabled ? <PauseCircle className="mr-2 h-4 w-4" /> : <PlayCircle className="mr-2 h-4 w-4" />}
                                                        {group.enabled ? "Turn off" : "Turn on"}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem onClick={() => setDeleting(group)} className="text-red-600 focus:text-red-600">
                                                        <Trash2 className="mr-2 h-4 w-4" /> Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </Section>

            <DeleteGroupDialog
                group={deleting}
                onOpenChange={(open) => !open && setDeleting(null)}
                onDeleted={(id) => setGroups((list) => list.filter((g) => g.id !== id))}
            />
        </PageShell>
    )
}
