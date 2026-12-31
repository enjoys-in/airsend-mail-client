"use client"

import * as React from "react"
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { errorMessage, type Group } from "./types"

/** Deletes a group once its address is typed. */
export function DeleteGroupDialog({
    group,
    onOpenChange,
    onDeleted,
}: {
    group: Pick<Group, "id" | "address"> | null
    onOpenChange: (open: boolean) => void
    onDeleted: (id: string) => void
}) {
    const { toast } = useToast()
    const [typed, setTyped] = React.useState("")
    const [busy, setBusy] = React.useState(false)

    React.useEffect(() => {
        if (group) setTyped("")
    }, [group])

    const matches = !!group && typed.trim().toLowerCase() === group.address.toLowerCase()

    const remove = async () => {
        if (!group || !matches) return
        setBusy(true)
        try {
            await API.adminDeleteGroup(group.id)
            toast({ title: "Group deleted", description: group.address })
            onOpenChange(false)
            onDeleted(group.id)
        } catch (err) {
            toast({ title: "Could not delete the group", description: errorMessage(err, "Try again."), variant: "destructive" })
        } finally {
            setBusy(false)
        }
    }

    return (
        <AlertDialog open={!!group} onOpenChange={(open) => !busy && onOpenChange(open)}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Delete this group?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Mail sent to <span className="font-medium text-foreground">{group?.address}</span> will no longer reach its members. Mail they already got stays in their mailboxes.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="space-y-1.5">
                    <Label htmlFor="delete-group-confirm" className="text-xs">Type the group address to confirm</Label>
                    <Input
                        id="delete-group-confirm"
                        autoComplete="off"
                        value={typed}
                        placeholder={group?.address}
                        onChange={(e) => setTyped(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") remove()
                        }}
                    />
                </div>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
                    <Button className="bg-red-600 text-white hover:bg-red-700" disabled={!matches || busy} onClick={remove}>
                        {busy ? "Deleting…" : "Delete group"}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}
