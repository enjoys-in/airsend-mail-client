"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { Pill, Section } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { useAdminCacheTick } from "@/hooks/use-cached-api"

interface CatchAllState {
    domain: string
    enabled: boolean
    mailbox: string | null
    send_as: boolean
    domain_verified: boolean
    /** The domain's mailboxes, for the picker. */
    mailboxes: string[]
}

function errorMessage(error: unknown, fallback: string): string {
    const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
    return message || (error instanceof Error ? error.message : fallback)
}

const TITLE = "Catch-all"
const DESCRIPTION = "Mail to an address of this domain that has no mailbox goes to one mailbox instead of bouncing."

/**
 * Catch-all for one domain: mail to an address with no mailbox is delivered to the chosen
 * mailbox, whose rules then run on it. Optionally that mailbox can also reply as the caught addresses.
 */
export function CatchAllCard({ domainId }: { domainId: string }) {
    const { toast } = useToast()
    const [state, setState] = useState<CatchAllState | null>(null)
    const [mailbox, setMailbox] = useState("")
    const [sendAs, setSendAs] = useState(false)
    const [saving, setSaving] = useState(false)
    const [loadError, setLoadError] = useState("")

    const load = useCallback(async () => {
        try {
            const { data } = await API.getDomainCatchAll(domainId)
            if (!data.success) throw new Error(data.message)
            const result = data.result as CatchAllState
            setState(result)
            setMailbox(result.mailbox ?? result.mailboxes[0] ?? "")
            setSendAs(!!result.send_as)
            setLoadError("")
        } catch (error) {
            setLoadError(errorMessage(error, "Could not load the catch-all setting"))
        }
    }, [domainId])

    // Re-read when the background refresh of a stored admin response brings new data
    const cacheTick = useAdminCacheTick()
    useEffect(() => {
        void load()
    }, [load, cacheTick])

    const save = useCallback(async (enabled: boolean) => {
        if (!state) return
        setSaving(true)
        try {
            const { data } = await API.updateDomainCatchAll(domainId, enabled ? { enabled, mailbox, send_as: sendAs } : { enabled })
            if (!data.success) throw new Error(data.message)
            setState((prev) => prev && { ...prev, ...data.result })
            setSendAs(!!data.result.send_as)
            toast({ title: data.message || (enabled ? "Catch-all saved" : "Catch-all turned off") })
        } catch (error) {
            toast({ variant: "destructive", title: TITLE, description: errorMessage(error, "Could not save") })
        } finally {
            setSaving(false)
        }
    }, [domainId, mailbox, sendAs, state, toast])

    if (loadError || !state) {
        return (
            <Section title={TITLE} description={DESCRIPTION}>
                {loadError ? <p className="text-sm text-muted-foreground">{loadError}</p> : <Skeleton className="h-16 w-full" />}
            </Section>
        )
    }

    const blockedReason = !state.domain_verified
        ? "Verify the domain before turning on catch-all."
        : state.mailboxes.length === 0
            ? "Create a mailbox on this domain first: it receives the caught mail."
            : ""
    const changed = state.enabled && (mailbox !== (state.mailbox ?? "") || sendAs !== !!state.send_as)

    return (
        <Section
            title={TITLE}
            description={DESCRIPTION}
            actions={<Pill tone={state.enabled ? "green" : "neutral"}>{state.enabled ? "Active" : "Off"}</Pill>}
        >
            <div className="space-y-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                        <p className="text-sm font-medium">
                            {state.enabled
                                ? <>Mail to unknown addresses of <b>{state.domain}</b> goes to <b>{state.mailbox}</b></>
                                : <>Mail to unknown addresses of <b>{state.domain}</b> is returned to the sender</>}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Addresses with their own mailbox keep getting their mail. Caught mail keeps the address it was
                            sent to (X-Original-To), so the mailbox&apos;s rules can sort it.
                        </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                        {saving && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                        <Switch
                            checked={state.enabled}
                            disabled={saving || (!state.enabled && (blockedReason !== "" || !mailbox))}
                            onCheckedChange={(enabled) => void save(enabled)}
                            aria-label="Catch-all"
                        />
                    </div>
                </div>

                {blockedReason && !state.enabled ? (
                    <p className="text-xs text-muted-foreground">{blockedReason}</p>
                ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="space-y-1.5 sm:w-72">
                            <Label className="text-xs">Receiving mailbox</Label>
                            <Select value={mailbox || undefined} onValueChange={setMailbox} disabled={saving}>
                                <SelectTrigger aria-label="Receiving mailbox">
                                    <SelectValue placeholder="Choose a mailbox" />
                                </SelectTrigger>
                                <SelectContent>
                                    {state.mailboxes.map((m) => (
                                        <SelectItem key={m} value={m}>{m}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-center gap-2 sm:pb-2.5">
                            <Checkbox id="catch-all-send-as" checked={sendAs} disabled={saving} onCheckedChange={(v) => setSendAs(v === true)} />
                            <Label htmlFor="catch-all-send-as" className="text-sm font-normal cursor-pointer">Can reply as the caught address</Label>
                        </div>
                        {changed && (
                            <Button size="sm" disabled={saving || !mailbox} onClick={() => void save(true)} className="sm:mb-0.5">
                                Save
                            </Button>
                        )}
                    </div>
                )}
                {sendAs && (
                    <p className="text-xs text-muted-foreground">
                        The mailbox can send as any address of {state.domain} that no other account owns. The domain&apos;s other mailboxes lose
                        that permission.
                    </p>
                )}
            </div>
        </Section>
    )
}
