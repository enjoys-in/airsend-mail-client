"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertTriangle, Loader2, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { API } from "@/lib/api/handler"
import type { IOrganization } from "../_lib/types"
import { OrgPage, PageHeader, Panel } from "../_components/kit"
import { useAdminCacheTick } from "@/hooks/use-cached-api"

export default function DangerZonePage() {
    const [confirmText, setConfirmText] = React.useState("")
    const [selectedOrg, setSelectedOrg] = React.useState("")
    const [organizations, setOrganizations] = React.useState<IOrganization[]>([])

    // Re-read when the background refresh of a stored admin response brings new data
    const cacheTick = useAdminCacheTick()
    React.useEffect(() => {
        API.getOrganizations()
            .then((res) => setOrganizations(res.data?.result || res.data || []))
            .catch(() => {})
    }, [cacheTick])

    // Ids can come back as numbers: the select works with strings
    const selected = organizations.find((o) => String(o.id) === selectedOrg)
    const selectedName = selected?.name ?? selectedOrg
    const isDeleteEnabled = confirmText === "DELETE" && !!selected
    const [deleting, setDeleting] = React.useState(false)

    const handleDelete = async () => {
        setDeleting(true)
        try {
            const res = await API.deleteOrganization(selectedOrg)
            if (res.data?.success === false) throw new Error(res.data?.message || "Could not delete the organization")
            setOrganizations((prev) => prev.filter((o) => String(o.id) !== selectedOrg))
            toast.success(`${selectedName} was deleted`)
            setConfirmText("")
            setSelectedOrg("")
        } catch (err: any) {
            toast.error(err?.response?.data?.message || err?.message || "Could not delete the organization")
        } finally {
            setDeleting(false)
        }
    }

    return (
        <OrgPage>
            <PageHeader title="Danger zone" description="Actions here cannot be undone. Take a moment before you confirm." />

            <Panel className="border-red-500/30">
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                    {/* What it does */}
                    <div className="space-y-3 border-b border-red-500/20 px-5 py-5 lg:border-b-0 lg:border-r">
                        <div className="flex items-center gap-2">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-600 dark:text-red-400">
                                <Trash2 className="h-4 w-4" />
                            </span>
                            <h2 className="text-sm font-medium">Delete an organization</h2>
                        </div>
                        <p className="text-xs text-muted-foreground">Permanently deletes the organization and everything that belongs to it:</p>
                        <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                            <li>its domains</li>
                            <li>its user accounts and their mail</li>
                            <li>its settings and configuration</li>
                        </ul>
                        <p className="text-xs font-medium text-red-600 dark:text-red-400">This cannot be undone.</p>
                    </div>

                    {/* The steps */}
                    <div className="space-y-4 px-5 py-5">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="min-w-0 space-y-2">
                                <Label htmlFor="danger-org">Organization</Label>
                                <Select value={selectedOrg} onValueChange={setSelectedOrg}>
                                    <SelectTrigger id="danger-org" className="w-full">
                                        <SelectValue placeholder="Choose an organization..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {organizations.length === 0 ? (
                                            <div className="px-2 py-1.5 text-xs text-muted-foreground">No organizations</div>
                                        ) : (
                                            organizations.map((org) => (
                                                <SelectItem key={org.id} value={String(org.id)}>
                                                    {org.id} — {org.name}
                                                </SelectItem>
                                            ))
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="min-w-0 space-y-2">
                                <Label htmlFor="danger-confirm">
                                    Type <span className="font-mono text-foreground">DELETE</span> to confirm
                                </Label>
                                <Input
                                    id="danger-confirm"
                                    value={confirmText}
                                    onChange={(e) => setConfirmText(e.target.value)}
                                    placeholder="DELETE"
                                    autoComplete="off"
                                    spellCheck={false}
                                    className="w-full font-mono"
                                />
                            </div>
                        </div>

                        <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center">
                            <p className="text-xs text-muted-foreground">
                                {selected ? (
                                    <>
                                        Deletes <span className="font-medium text-foreground">{selectedName}</span>
                                        {selected.id != null && <span className="font-mono"> (#{selected.id})</span>}.
                                    </>
                                ) : (
                                    "Choose an organization, then type DELETE."
                                )}
                            </p>
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button
                                        variant="outline"
                                        disabled={!isDeleteEnabled || deleting}
                                        className="border-red-500/40 text-red-600 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400 dark:hover:text-red-400"
                                    >
                                        {deleting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                                        Delete organization
                                    </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                        <AlertDialogTitle className="flex items-center gap-2">
                                            <AlertTriangle className="h-5 w-5 text-destructive" />
                                            Are you absolutely sure?
                                        </AlertDialogTitle>
                                        <AlertDialogDescription>
                                            This will permanently delete <strong>{selectedName}</strong> and all of its data. This action cannot be undone.
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                        <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={handleDelete}>
                                            Yes, delete organization
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </div>
                    </div>
                </div>
            </Panel>
        </OrgPage>
    )
}
