"use client"

import * as React from "react"
import { KeyRound, Loader2 } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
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
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"

type Mode = "reencrypt" | "keep"

interface Rotation {
    mode: Mode
    status: "running" | "done" | "failed"
    started_at: string
    finished_at?: string
    from_version: string
    to_version: string
    total: number
    pass: number
    scanned: number
    reencrypted: number
    unreadable: number
    error?: string
}

interface KeyStatus {
    key_version: string
    created_at: string | null
    retired: Array<{ key_version: string; retired_at: string }>
    rotation: Rotation | null
}

const POLL_MS = 3000

const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString() : "")

/**
 * The mailbox's PGP key (h-panel › Account settings): what it is, and changing it. A change keeps the old key until
 * old mail no longer needs it: re-encrypted to the new key (the default) or left on the old one.
 */
export function EncryptionKeySection({ account }: { account: string }) {
    const { toast } = useToast()
    const [status, setStatus] = React.useState<KeyStatus | null>(null)
    const [error, setError] = React.useState<string | null>(null)
    const [open, setOpen] = React.useState(false)
    const [mode, setMode] = React.useState<Mode>("reencrypt")
    const [saving, setSaving] = React.useState(false)

    const load = React.useCallback(async () => {
        try {
            const { data } = await API.handleGetPgpKey(account)
            if (!data?.success) throw new Error(data?.message || "Could not read the key")
            setStatus(data.result)
            setError(null)
        } catch (e: any) {
            setError(e?.response?.data?.message || e?.message || "Could not read the key")
        }
    }, [account])

    React.useEffect(() => { void load() }, [load])

    const running = status?.rotation?.status === "running"
    React.useEffect(() => {
        if (!running) return
        const id = setInterval(() => { void load() }, POLL_MS)
        return () => clearInterval(id)
    }, [running, load])

    const rotate = async () => {
        setSaving(true)
        try {
            const { data } = await API.handleRotatePgpKey(account, mode)
            if (!data?.success) throw new Error(data?.message || "Could not change the key")
            setStatus(data.result)
            setOpen(false)
            toast({ title: "New encryption key", description: data.message })
        } catch (e: any) {
            toast({ title: "Error", description: e?.response?.data?.message || e?.message, variant: "destructive" })
        } finally {
            setSaving(false)
        }
    }

    const r = status?.rotation
    return (
        <Card>
            <CardHeader>
                <CardTitle><KeyRound className="h-4 w-4" /> Encryption key</CardTitle>
                <CardDescription>The PGP key this mailbox&apos;s mail is stored encrypted with.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {!status && !error && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                {error && <p className="text-sm text-destructive">{error}</p>}
                {status && (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-0.5 text-sm">
                                <div>
                                    Key <span className="font-mono">{status.key_version}</span>
                                    {status.created_at && <span className="text-muted-foreground"> · created {when(status.created_at)}</span>}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {status.retired.length === 0
                                        ? "No old keys kept."
                                        : `${status.retired.length} old key${status.retired.length > 1 ? "s" : ""} kept for mail still encrypted to ${status.retired.length > 1 ? "them" : "it"} (decrypt only).`}
                                </div>
                            </div>
                            <Button variant="outline" size="sm" disabled={running} onClick={() => { setMode("reencrypt"); setOpen(true) }}>
                                Change key
                            </Button>
                        </div>

                        {r && <RotationProgress rotation={r} />}
                    </>
                )}

                <AlertDialog open={open} onOpenChange={(o) => !saving && setOpen(o)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Change the encryption key of {account}?</AlertDialogTitle>
                            <AlertDialogDescription>
                                New mail is encrypted to the new key from now on. Mail apps, the web and the desktop app keep working;
                                nobody is signed out. What should happen to the mail already in the mailbox?
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <RadioGroup value={mode} onValueChange={(v) => setMode(v as Mode)} className="space-y-3">
                            <label htmlFor="pgp-reencrypt" className="flex cursor-pointer gap-3 rounded-lg border border-border/70 p-3">
                                <RadioGroupItem id="pgp-reencrypt" value="reencrypt" className="mt-0.5" />
                                <div className="space-y-1">
                                    <Label htmlFor="pgp-reencrypt" className="cursor-pointer">Re-encrypt all mail with the new key (recommended)</Label>
                                    <p className="text-xs text-muted-foreground">
                                        Mail is moved to the new key in the background and stays readable the whole time. When every
                                        message is on the new key, the old key is deleted. Choose this if the old key may have leaked.
                                    </p>
                                </div>
                            </label>
                            <label htmlFor="pgp-keep" className="flex cursor-pointer gap-3 rounded-lg border border-border/70 p-3">
                                <RadioGroupItem id="pgp-keep" value="keep" className="mt-0.5" />
                                <div className="space-y-1">
                                    <Label htmlFor="pgp-keep" className="cursor-pointer">Keep old mail on the old key</Label>
                                    <p className="text-xs text-muted-foreground">
                                        Nothing is rewritten. The old key is kept, decrypt only, so old mail stays readable. It stays
                                        on the server for as long as that mail does.
                                    </p>
                                </div>
                            </label>
                        </RadioGroup>
                        <AlertDialogFooter>
                            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
                            <AlertDialogAction disabled={saving} onClick={(e) => { e.preventDefault(); void rotate() }}>
                                {saving ? "Changing…" : "Change key"}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </CardContent>
        </Card>
    )
}

function RotationProgress({ rotation: r }: { rotation: Rotation }) {
    const unreadable = r.unreadable > 0 && (
        <p className="text-xs text-muted-foreground">
            {r.unreadable} message{r.unreadable > 1 ? "s are" : " is"} encrypted to a key this mailbox never had: no key
            of the mailbox can open {r.unreadable > 1 ? "them" : "it"}, so {r.unreadable > 1 ? "they were" : "it was"} left as is.
        </p>
    )
    if (r.status === "running") {
        const firstPass = r.pass <= 1
        const pct = r.total > 0 ? Math.min(100, Math.round((r.scanned / r.total) * 100)) : 100
        return (
            <div className="space-y-2 rounded-lg border border-border/70 p-3">
                <div className="flex items-center gap-2 text-sm">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {firstPass
                        ? `Re-encrypting mail: ${r.scanned.toLocaleString()} of ${r.total.toLocaleString()} looked at, ${r.reencrypted.toLocaleString()} moved`
                        : `${r.reencrypted.toLocaleString()} messages moved. A last check for mail written with the old key follows 15 minutes after the change; then the old key is deleted.`}
                </div>
                {firstPass && <Progress value={pct} className="h-1.5" />}
                {unreadable}
            </div>
        )
    }
    if (r.status === "failed") {
        return <p className="text-sm text-destructive">The last key change stopped: {r.error || "unknown error"}. Old mail stays readable with the old key.</p>
    }
    return (
        <div className="space-y-1 text-xs text-muted-foreground">
            <p>
                {r.mode === "keep"
                    ? `Key changed ${when(r.finished_at || r.started_at)}; old mail was left on the old key.`
                    : `Key changed ${when(r.started_at)}; ${r.reencrypted.toLocaleString()} message${r.reencrypted === 1 ? "" : "s"} re-encrypted, finished ${when(r.finished_at)}.`}
            </p>
            {r.error && <p>{r.error}</p>}
            {unreadable}
        </div>
    )
}
