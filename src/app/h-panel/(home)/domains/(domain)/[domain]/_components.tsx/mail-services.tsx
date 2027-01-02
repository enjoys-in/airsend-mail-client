"use client"

import * as React from "react"
import moment from "moment"
import { AlertTriangle, ExternalLink, Info, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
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
} from "@/components/ui/alert-dialog"
import { useToast } from "@/components/ui/use-toast"
import { Pill, Section, type Tone } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import type { MailServicesState, MtaStsMode } from "@/lib/types/mail-services"
import { CopyValue, SERVICE_STATUS, ServiceRecordsTable } from "./mail-service-records"

type Load = { kind: "loading" } | { kind: "unsupported" } | { kind: "error"; message: string } | { kind: "ready"; data: MailServicesState }

const TITLE = "Mail services"

const MODES: { value: MtaStsMode; label: string; tone: Tone; explain: string }[] = [
    { value: "off", label: "Off", tone: "neutral", explain: "No policy is published. Senders deliver with or without encryption, as they choose." },
    {
        value: "testing",
        label: "Testing",
        tone: "blue",
        explain: "Senders check the policy and report problems, but still deliver if encryption fails. Start here.",
    },
    {
        value: "enforce",
        label: "Enforce",
        tone: "green",
        explain: "Senders that support MTA-STS deliver only over verified encryption to the mail servers in the policy, or not at all.",
    },
    {
        value: "none",
        label: "Withdraw policy",
        tone: "amber",
        explain:
            "Tells senders that remember your policy to stop using it. Use this to turn MTA-STS off cleanly: update the TXT record, wait at least 7 days, then choose Off and delete the TXT record.",
    },
]
const modeMeta = (mode: MtaStsMode) => MODES.find((m) => m.value === mode) ?? MODES[0]

function errorMessage(error: unknown, fallback: string): string {
    const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
    return message || (error instanceof Error ? error.message : fallback)
}

const statusOf = (error: unknown) => (error as { response?: { status?: number } })?.response?.status

/**
 * Mail services of one domain (GET / PUT /domain/:id/mail-services): MTA-STS with its mode, TLS reporting, and the
 * records mail apps use to set themselves up. Hidden when the API doesn't have the endpoint (404); `onSupport` tells
 * the page, which then keeps or drops the old optional records of its DNS table. A new `refreshKey` checks the records
 * again (e.g. after one-click DNS wrote them).
 */
export function MailServicesSection({
    domainId,
    onSupport,
    refreshKey,
}: {
    domainId: string
    onSupport: (supported: boolean) => void
    refreshKey?: number
}) {
    const { toast } = useToast()
    const [load, setLoad] = React.useState<Load>({ kind: "loading" })
    const [checking, setChecking] = React.useState(false)
    const [saving, setSaving] = React.useState(false)
    const supportRef = React.useRef(onSupport)
    React.useEffect(() => {
        supportRef.current = onSupport
    }, [onSupport])

    /** `manual`: the admin asked (Check again): a failure is also told in a toast, the last answer stays on screen. */
    const fetchState = React.useCallback(async (manual = false) => {
        try {
            const data = await API.adminGetDomainMailServices(domainId)
            setLoad({ kind: "ready", data })
            supportRef.current(true)
        } catch (error) {
            if (statusOf(error) === 404) {
                setLoad({ kind: "unsupported" })
                supportRef.current(false)
                return
            }
            supportRef.current(true)
            setLoad((prev) => (prev.kind === "ready" ? prev : { kind: "error", message: errorMessage(error, "Could not load the mail services") }))
            if (manual) toast({ variant: "destructive", title: TITLE, description: errorMessage(error, "Could not check the records") })
        }
    }, [domainId, toast])

    React.useEffect(() => {
        void fetchState()
    }, [fetchState, refreshKey])

    const checkAgain = async () => {
        setChecking(true)
        await fetchState(true)
        setChecking(false)
    }

    const setMode = async (mode: MtaStsMode) => {
        if (load.kind !== "ready") return
        const before = load.data.mta_sts.policy_id
        setSaving(true)
        try {
            const data = await API.adminSetDomainMtaStsMode(domainId, mode)
            setLoad({ kind: "ready", data })
            const txt = data.mta_sts.records.find((r) => r.type === "TXT")
            const idChanged = mode !== "off" && data.mta_sts.policy_id !== before && !!txt
            toast({
                title: `MTA-STS: ${modeMeta(mode).label}`,
                description: idChanged ? `Now change the TXT record ${txt.name} to "${txt.value}".` : undefined,
            })
        } catch (error) {
            toast({ variant: "destructive", title: "MTA-STS", description: errorMessage(error, "Could not save") })
        } finally {
            setSaving(false)
        }
    }

    if (load.kind === "unsupported") return null
    if (load.kind === "loading" || load.kind === "error") {
        return (
            <Section title={TITLE} description="MTA-STS, TLS reports and mail-app setup for this domain.">
                {load.kind === "error" ? (
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-muted-foreground">{load.message}</p>
                        <Button variant="outline" size="sm" onClick={() => void checkAgain()} disabled={checking}>
                            {checking ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
                            Try again
                        </Button>
                    </div>
                ) : (
                    <Skeleton className="h-24 w-full" />
                )}
            </Section>
        )
    }

    const data = load.data
    if (!data.verified || data.mta_sts.status === "unavailable") {
        return (
            <Section title={TITLE} description="MTA-STS, TLS reports and mail-app setup for this domain.">
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    Verify the domain first. Encryption for incoming mail (MTA-STS), TLS reports and automatic mail-app setup are available once
                    its DNS records are verified.
                </p>
            </Section>
        )
    }

    const checked = data.checked_at ? moment(data.checked_at).fromNow() : null
    const refresh = (
        <Button variant="outline" size="sm" onClick={() => void checkAgain()} disabled={checking || saving}>
            {checking ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
            Check again
        </Button>
    )

    return (
        <>
            <MtaStsCard data={data} saving={saving} onMode={(m) => void setMode(m)} actions={refresh} checked={checked} />
            <TlsRptCard data={data} />
            <MailAppsCard data={data} />
        </>
    )
}

function MtaStsCard({
    data,
    saving,
    onMode,
    actions,
    checked,
}: {
    data: MailServicesState
    saving: boolean
    onMode: (mode: MtaStsMode) => void
    actions: React.ReactNode
    checked: string | null
}) {
    const sts = data.mta_sts
    const [confirmEnforce, setConfirmEnforce] = React.useState(false)
    const notOk = sts.records.filter((r) => r.state !== "ok")
    // The API's own verdict when it sends one; older APIs: every listed record must be ok.
    const readyToEnforce = sts.ready_to_enforce ?? notOk.length === 0
    const mode = modeMeta(sts.mode)
    const status = SERVICE_STATUS[sts.status]

    const choose = (value: string) => {
        const next = value as MtaStsMode
        if (next === sts.mode) return
        if (next === "enforce" && !readyToEnforce) {
            setConfirmEnforce(true)
            return
        }
        onMode(next)
    }

    return (
        <Section
            title={
                <span className="flex flex-wrap items-center gap-2">
                    MTA-STS
                    <Pill tone={mode.tone}>{mode.label}</Pill>
                    <Pill tone={status.tone}>{status.label}</Pill>
                </span>
            }
            description={
                <>
                    Other mail servers must use encryption when delivering to you; start with Testing.
                    {checked && <> Checked {checked}.</>}
                </>
            }
            actions={actions}
            flush
        >
            <div className="space-y-4 p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="space-y-1.5 sm:w-56 sm:shrink-0">
                        <p className="text-xs font-medium">Mode</p>
                        <Select value={sts.mode} onValueChange={choose} disabled={saving}>
                            <SelectTrigger aria-label="MTA-STS mode">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {MODES.map((m) => (
                                    <SelectItem key={m.value} value={m.value}>
                                        {m.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="min-w-0 space-y-1 text-xs text-muted-foreground sm:pt-6">
                        <p className="flex items-center gap-1.5">
                            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            {mode.explain}
                        </p>
                        {(sts.mode === "testing" || sts.mode === "enforce") && (
                            <p>To stop, choose Withdraw policy first rather than Off, so senders that remember the policy let it go.</p>
                        )}
                        <p>Rollout: add the records below → Testing (reports come in, nothing is refused) → Enforce.</p>
                    </div>
                </div>

                {sts.policy && (
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-medium">Policy</span>
                            {sts.served ? (
                                <a
                                    href={sts.policy_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-mono text-muted-foreground underline underline-offset-4 hover:text-foreground"
                                >
                                    {sts.policy_url}
                                    <ExternalLink className="h-3 w-3" />
                                </a>
                            ) : (
                                <span className="text-amber-700 dark:text-amber-400">
                                    Not reachable yet at <span className="font-mono">{sts.policy_url}</span>: add the CNAME record below.
                                </span>
                            )}
                        </div>
                        <pre className="overflow-x-auto rounded-lg bg-muted/40 p-3 font-mono text-xs">{sts.policy}</pre>
                    </div>
                )}
            </div>

            {sts.records.length > 0 && (
                <div className="border-t border-border/70">
                    <ServiceRecordsTable records={sts.records} />
                </div>
            )}
            {!sts.policy_id && (
                <p className="border-t border-border/70 px-5 py-3 text-xs text-muted-foreground">
                    The <span className="font-mono">_mta-sts</span> TXT record appears here once you choose a mode: its id comes from the policy.
                </p>
            )}

            <AlertDialog open={confirmEnforce} onOpenChange={setConfirmEnforce}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 text-amber-600" />
                            Enforce with records that aren&apos;t right?
                        </AlertDialogTitle>
                        <AlertDialogDescription asChild>
                            <div className="space-y-2">
                                <p>
                                    {notOk.length === 0
                                        ? "MTA-STS isn't ready yet: the policy or its TXT record isn't published."
                                        : notOk.length === 1
                                          ? "One record isn't right yet."
                                          : `${notOk.length} records aren't right yet.`}{" "}
                                    With Enforce, senders that support MTA-STS may refuse to deliver mail to {data.domain} until it is fixed.
                                </p>
                                <ul className="list-disc space-y-1 pl-5 text-xs">
                                    {notOk.map((r) => (
                                        <li key={`${r.type} ${r.name}`}>{r.message || `${r.type} ${r.name}`}</li>
                                    ))}
                                </ul>
                            </div>
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-600 text-white hover:bg-red-700"
                            onClick={() => {
                                setConfirmEnforce(false)
                                onMode("enforce")
                            }}
                        >
                            Enforce anyway
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Section>
    )
}

function TlsRptCard({ data }: { data: MailServicesState }) {
    const rpt = data.tls_rpt
    const status = SERVICE_STATUS[rpt.status]
    return (
        <Section
            title={
                <span className="flex flex-wrap items-center gap-2">
                    TLS reports
                    <Pill tone={status.tone}>{status.label}</Pill>
                </span>
            }
            description={
                <>
                    Mail servers send daily reports about encryption problems when delivering to you. They go to AirSend at{" "}
                    <span className="font-mono">{rpt.address}</span>, which runs your mail servers. You may add your own address to the record too.
                </>
            }
            flush
        >
            <ServiceRecordsTable records={rpt.records} />
        </Section>
    )
}

function ServiceUrl({ label, url, served }: { label: string; url: string; served: boolean }) {
    if (!url) return null
    return (
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <span className="w-24 shrink-0 text-xs font-medium">{label}</span>
            <span className="flex min-w-0 items-center gap-1">
                <code className="break-all font-mono text-xs">{url}</code>
                <CopyValue value={url} label={`${label} URL`} />
            </span>
            <Pill tone={served ? "green" : "amber"}>{served ? "Reachable" : "Waiting for the CNAME"}</Pill>
        </div>
    )
}

function MailAppsCard({ data }: { data: MailServicesState }) {
    const auto = data.autoconfig
    const status = SERVICE_STATUS[auto.status]
    const srvStatus = SERVICE_STATUS[data.srv_status]
    return (
        <Section
            title={
                <span className="flex flex-wrap items-center gap-2">
                    Mail app setup
                    <Pill tone={status.tone}>{status.label}</Pill>
                </span>
            }
            description="With these records, Thunderbird and Outlook fill in the server settings themselves: people enter only their address and password."
            flush
        >
            <ServiceRecordsTable records={auto.records} />
            <div className="space-y-2 border-t border-border/70 p-5">
                <ServiceUrl label="Thunderbird" url={auto.thunderbird_url} served={auto.served.autoconfig} />
                <ServiceUrl label="Outlook" url={auto.outlook_url} served={auto.served.autodiscover} />
                <p className="text-xs text-muted-foreground">
                    Apple Mail: each person downloads a profile in webmail under Settings → IMAP/SMTP.
                </p>
            </div>
            {data.srv.length > 0 && (
                <div className="border-t border-border/70">
                    <div className="flex flex-wrap items-center gap-2 px-5 pt-4">
                        <p className="text-xs font-medium">SRV records (optional)</p>
                        <Pill tone={srvStatus.tone}>{srvStatus.label}</Pill>
                        <p className="w-full text-xs text-muted-foreground">For other mail apps that look up the IMAP and SMTP servers of a domain.</p>
                    </div>
                    <ServiceRecordsTable records={data.srv} />
                </div>
            )}
        </Section>
    )
}
