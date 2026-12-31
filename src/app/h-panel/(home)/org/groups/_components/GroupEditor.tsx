"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState, PageHeader, PageShell, Pill } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { DeleteGroupDialog } from "./DeleteGroupDialog"
import { GroupForm } from "./GroupForm"
import { errorMessage, type GroupDetail } from "./types"

/** h-panel /groups/[id]: edit a group and see who it delivers to. */
export function GroupEditor({ id }: { id: string }) {
    const router = useRouter()
    const [group, setGroup] = React.useState<GroupDetail | null>(null)
    const [failed, setFailed] = React.useState<string | null>(null)
    const [deleting, setDeleting] = React.useState(false)

    const load = React.useCallback(async () => {
        try {
            const { data } = await API.adminGetGroup(id)
            const result = (data as { result?: GroupDetail })?.result
            if (!result) throw new Error("This group doesn't exist.")
            setGroup(result)
            setFailed(null)
        } catch (err) {
            setFailed(errorMessage(err, "Could not load the group."))
        }
    }, [id])

    React.useEffect(() => {
        load()
    }, [load])

    const back = { href: "/h-panel/org/groups", label: "Groups" }

    if (failed && !group) {
        return (
            <PageShell>
                <PageHeader back={back} title="Group" />
                <EmptyState title="Could not load the group" description={failed} action={<Button size="sm" variant="outline" onClick={load}>Try again</Button>} />
            </PageShell>
        )
    }

    if (!group) {
        return (
            <PageShell>
                <PageHeader back={back} title={<Skeleton className="h-7 w-48" />} />
                <div className="space-y-4">
                    <Skeleton className="h-48 w-full rounded-xl" />
                    <Skeleton className="h-64 w-full rounded-xl" />
                </div>
            </PageShell>
        )
    }

    return (
        <PageShell>
            <PageHeader
                back={back}
                title={
                    <span className="inline-flex flex-wrap items-center gap-2">
                        {group.name || group.address}
                        <Pill tone={group.enabled ? "green" : "neutral"}>{group.enabled ? "On" : "Off"}</Pill>
                    </span>
                }
                description={group.address}
                actions={
                    <Button variant="outline" size="sm" className="h-9 gap-1.5 text-red-600 hover:text-red-700" onClick={() => setDeleting(true)}>
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete group
                    </Button>
                }
            />
            {/* The detail is read again after a save: the PUT answer has no resolved members */}
            <GroupForm key={group.id} group={group} onSaved={() => load()} />
            <DeleteGroupDialog
                group={deleting ? group : null}
                onOpenChange={setDeleting}
                onDeleted={() => router.push("/h-panel/org/groups")}
            />
        </PageShell>
    )
}
