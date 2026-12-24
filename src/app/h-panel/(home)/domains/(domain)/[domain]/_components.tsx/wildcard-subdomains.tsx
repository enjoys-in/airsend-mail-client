"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2, Lock } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/components/ui/use-toast"
import CopyToClipboard from "@/components/common/copyToClipboard"
import { Pill, Section } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { dnsRecordsValue } from "@/lib/utils"
import { useAdminCacheTick } from "@/hooks/use-cached-api"

interface DnsRecord {
    type: number
    name: string
    ttl: number
    data: string
}

interface WildcardState {
    domain: string
    entitled: boolean
    enabled: boolean
    mailbox: string | null
    domain_verified: boolean
    mailboxes: string[]
    dns_records: DnsRecord[]
    examples: string[]
}

function errorMessage(error: unknown, fallback: string): string {
    const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
    return message || (error instanceof Error ? error.message : fallback)
}

/**
 * Wildcard subdomains (*.domain.tld) — paid. One mailbox receives every address on every subdomain
 * (a@user.domain, b@agent.domain, c@user.notification.domain) and can send as any of them over
 * SMTP (587) and the API, display name included.
 */
export function WildcardSubdomains({ domainId }: { domainId: string }) {
    const { toast } = useToast()
    const [state, setState] = useState<WildcardState | null>(null)
    const [mailbox, setMailbox] = useState<string>("")
    const [saving, setSaving] = useState(false)
    const [loadError, setLoadError] = useState("")

    const load = useCallback(async () => {
        try {
            const { data } = await API.getDomainWildcard(domainId)
            if (!data.success) throw new Error(data.message)
            const result = data.result as WildcardState
            setState(result)
            setMailbox(result.mailbox ?? result.mailboxes[0] ?? "")
        } catch (error) {
            setLoadError(errorMessage(error, "Could not load wildcard settings"))
        }
    }, [domainId])

    // Re-read when the background refresh of a stored admin response brings new data
    const cacheTick = useAdminCacheTick()
    useEffect(() => {
        void load()
    }, [load, cacheTick])

    const save = useCallback(async (enabled: boolean, target?: string) => {
        if (!state) return
        setSaving(true)
        try {
            const { data } = await API.updateDomainWildcard(domainId, enabled ? { enabled, mailbox: target ?? mailbox } : { enabled })
            if (!data.success) throw new Error(data.message)
            setState((prev) => prev && { ...prev, enabled: data.result.enabled, mailbox: data.result.mailbox })
            toast({ title: data.message })
        } catch (error) {
            toast({ variant: "destructive", title: "Wildcard subdomains", description: errorMessage(error, "Could not save") })
        } finally {
            setSaving(false)
        }
    }, [domainId, mailbox, state, toast])

    if (loadError) {
        return (
            <Section title="Wildcard subdomains" description="*.domain addresses delivered to one mailbox.">
                <p className="text-sm text-muted-foreground">{loadError}</p>
            </Section>
        )
    }
    if (!state) {
        return (
            <Section title="Wildcard subdomains" description="*.domain addresses delivered to one mailbox.">
                <Skeleton className="h-16 w-full" />
            </Section>
        )
    }

    const wildcardName = `*.${state.domain}`
    const locked = !state.entitled
    const blockedReason = locked
        ? "Wildcard subdomains is a paid feature. Upgrade your plan to enable it."
        : !state.domain_verified
            ? "Verify the domain before enabling wildcard subdomains."
            : state.mailboxes.length === 0
                ? "Create a mailbox on this domain first; it will receive and send for every subdomain."
                : ""

    return (
        <Section
            title={
                <span className="flex items-center gap-2">
                    Wildcard subdomains
                    <Pill tone="violet">Paid</Pill>
                </span>
            }
            description={`Every address on every subdomain of ${state.domain} goes to one mailbox, which can also send as any of them.`}
            actions={<Pill tone={state.enabled ? "green" : "neutral"}>{state.enabled ? "Active" : "Off"}</Pill>}
        >
            <div className="space-y-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                        <p className="text-sm font-medium">
                            {state.enabled
                                ? <>Mail to <code className="font-mono">{wildcardName}</code> goes to <b>{state.mailbox}</b></>
                                : <>Enable <code className="font-mono">{wildcardName}</code> for this domain</>}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            No mailbox per subdomain: e.g. {state.examples.map((e, i) => (
                                <span key={e}>{i > 0 && ", "}<code className="font-mono">{e}</code></span>
                            ))}. Subdomains you registered as their own domain keep their own mailboxes.
                        </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                        {saving && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                        {locked && <Lock className="h-4 w-4 text-muted-foreground" aria-label="Paid feature" />}
                        <Switch
                            checked={state.enabled}
                            disabled={saving || (!state.enabled && blockedReason !== "")}
                            onCheckedChange={(checked) => void save(checked)}
                            aria-label={state.enabled ? "Disable wildcard subdomains" : "Enable wildcard subdomains"}
                        />
                    </div>
                </div>

                {blockedReason && !state.enabled && (
                    <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">{blockedReason}</p>
                )}

                {!locked && state.mailboxes.length > 0 && (
                    <div className="flex flex-wrap items-end gap-2 border-t border-border/70 pt-4">
                        <div className="min-w-[260px] flex-1 space-y-1.5 sm:max-w-sm">
                            <p className="text-xs font-medium">Wildcard mailbox</p>
                            <Select value={mailbox} onValueChange={setMailbox} disabled={saving}>
                                <SelectTrigger className="h-9" aria-label="Wildcard mailbox">
                                    <SelectValue placeholder="Choose a mailbox" />
                                </SelectTrigger>
                                <SelectContent>
                                    {state.mailboxes.map((m) => (
                                        <SelectItem key={m} value={m}>{m}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">Receives and sends (SMTP 587 and API) for every subdomain.</p>
                        </div>
                        {state.enabled && mailbox && mailbox !== state.mailbox && (
                            <Button size="sm" className="h-9" disabled={saving} onClick={() => void save(true, mailbox)}>
                                Change mailbox
                            </Button>
                        )}
                    </div>
                )}

                {!locked && (
                    <div className="space-y-2 border-t border-border/70 pt-4">
                        <div>
                            <p className="text-xs font-medium">DNS records for {wildcardName}</p>
                            <p className="text-xs text-muted-foreground">
                                Add these at your DNS provider so subdomain mail reaches us and passes SPF. DKIM and DMARC need nothing extra: subdomain mail is signed as {state.domain}.
                            </p>
                        </div>
                        <div className="overflow-x-auto rounded-lg border border-border/70">
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="pl-4">Type</TableHead>
                                        <TableHead>Name</TableHead>
                                        <TableHead>Value</TableHead>
                                        <TableHead className="pr-4">Priority</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {state.dns_records.map((record, index) => {
                                        const value = record.type === 15 ? record.data.split(" ")[1] : record.data
                                        return (
                                            <TableRow key={index}>
                                                <TableCell className="pl-4"><Pill>{dnsRecordsValue[record.type]}</Pill></TableCell>
                                                <TableCell className="font-mono text-sm">{record.name}</TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-1">
                                                        <code className="max-w-[420px] break-all whitespace-pre-wrap font-mono text-sm">{value}</code>
                                                        <CopyToClipboard text={value} />
                                                    </div>
                                                </TableCell>
                                                <TableCell className="pr-4 text-sm text-muted-foreground">{record.type === 15 ? record.data.split(" ")[0] : "-"}</TableCell>
                                            </TableRow>
                                        )
                                    })}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                )}
            </div>
        </Section>
    )
}
