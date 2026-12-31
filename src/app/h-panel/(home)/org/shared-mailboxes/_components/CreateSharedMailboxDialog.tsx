"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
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
import type { DomainItem } from "./types"

interface CreateSharedMailboxDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    selectedDomain?: DomainItem
    creating: boolean
    onSubmit: (payload: { localPart: string; displayName: string }) => Promise<boolean>
}

export function CreateSharedMailboxDialog({
    open,
    onOpenChange,
    selectedDomain,
    creating,
    onSubmit,
}: CreateSharedMailboxDialogProps) {
    const [localPart, setLocalPart] = React.useState("")
    const [displayName, setDisplayName] = React.useState("")

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!localPart.trim()) return
        const ok = await onSubmit({
            localPart: localPart.trim(),
            displayName: displayName.trim() || localPart.trim(),
        })
        if (ok) {
            setLocalPart("")
            setDisplayName("")
            onOpenChange(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-base font-medium">Create Shared Mailbox</DialogTitle>
                    <DialogDescription className="text-xs">
                        Dedicated shared mailboxes have no standalone password login and appear in members&apos; Shared Mailboxes sidebar.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="sm-address">Address</Label>
                        <div className="flex items-center gap-2">
                            <Input
                                id="sm-address"
                                value={localPart}
                                onChange={(e) => setLocalPart(e.target.value)}
                                placeholder="support"
                                required
                            />
                            {selectedDomain && !localPart.includes("@") && (
                                <span className="shrink-0 text-xs text-muted-foreground">
                                    @{selectedDomain.domain_name}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="sm-name">Display Name</Label>
                        <Input
                            id="sm-name"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Customer Support"
                            required
                        />
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" size="sm" disabled={creating || !selectedDomain}>
                            {creating && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                            Create Mailbox
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
