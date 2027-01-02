"use client"

import * as React from "react"
import moment from "moment"
import { AlertTriangle, ArrowRight, ExternalLink, Loader2, RefreshCw, Wand2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/components/ui/use-toast"
import { Pill, Section, type Tone } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import {
    apiErrorMessage,
    httpStatusOf,
    type CloudflareActionOp,
    type CloudflareApply,
    type CloudflareApplyStatus,
    type CloudflarePlannedAction,
    type CloudflarePlanWarning,
    type CloudflarePreview,
    type CloudflareRememberedToken,
    type CloudflareRequest,
} from "@/lib/types/domain-tools"

const TITLE = "One-click DNS with Cloudflare"
const CREATE_TOKEN_URL = "https://dash.cloudflare.com/profile/api-tokens"

const OP: Record<CloudflareActionOp, { label: string; tone: Tone }> = {
    create: { label: "Create", tone: "blue" },
    update: { label: "Update", tone: "amber" },
    noop: { label: "Keep", tone: "neutral" },
    conflict: { label: "Conflict", tone: "red" },
}

const RESULT: Record<CloudflareApplyStatus, { label: string; tone: Tone }> = {
    applied: { label: "Applied", tone: "green" },
    already_done: { label: "Already done", tone: "neutral" },
    stale: { label: "Changed since preview", tone: "amber" },
    failed: { label: "Failed", tone: "red" },
    conflict: { label: "Conflict", tone: "red" },
}

type Load = { kind: "loading" } | { kind: "unsupported" } | { kind: "error"; message: string } | { kind: "ready"; data: CloudflareRememberedToken }

const selectable = (a: CloudflarePlannedAction) => a.op === "create" || a.op === "update"

/** What an action writes, as one line (SRV: "priority weight port target"; MX with its priority). */
function written(a: CloudflarePlannedAction): string {
    if (a.type === "SRV" && a.data) return `${a.data.priority} ${a.data.weight} ${a.data.port} ${a.data.target}`
    if (a.type === "MX" && a.priority !== undefined) return `${a.priority} ${a.content}`
    return a.content
}

/**
 * One-click DNS (docs/domain-tools.md § 2): the admin's own Cloudflare token (used for the request, or remembered
 * encrypted for this domain), a preview of every record AirSend would create or change, apply of the ticked actions
 * with a result per record, then Verify and the mail-services check run again (`onApplied`). Hidden on an older API.
 */
export function CloudflareDnsCard({ domainId, domainName, onApplied }: { domainId: string; domainName: string; onApplied: () => void }) {
    const { toast } = useToast()
    const [load, setLoad] = React.useState<Load>({ kind: "loading" })
    const [token, setToken] = React.useState("")
    const [remember, setRemember] = React.useState(false)
    const [zoneId, setZoneId] = React.useState("")
    const [advanced, setAdvanced] = React.useState(false)
    const [preview, setPreview] = React.useState<CloudflarePreview | null>(null)
    const [selected, setSelected] = React.useState<Set<string>>(new Set())
    const [result, setResult] = React.useState<CloudflareApply | null>(null)
    const [busy, setBusy] = React.useState<"preview" | "apply" | "forget" | null>(null)
    const [error, setError] = React.useState("")
    const [verifyNote, setVerifyNote] = React.useState("")

    const fetchStatus = React.useCallback(async () => {
        try {
            setLoad({ kind: "ready", data: await API.adminGetCloudflareDns(domainId) })
        } catch (e) {
            if (httpStatusOf(e) === 404) setLoad({ kind: "unsupported" })
            else setLoad((prev) => (prev.kind === "ready" ? prev : { kind: "error", message: apiErrorMessage(e, "Could not load one-click DNS") }))
        }
    }, [domainId])

    React.useEffect(() => {
        void fetchStatus()
    }, [fetchStatus])

    if (load.kind === "unsupported") return null
    const description = "DNS on Cloudflare? Paste an API token and AirSend adds the records for you. Nothing changes until you apply, and unrelated records are never touched."
    if (load.kind !== "ready") {
        return (
            <Section title={TITLE} description={description}>
                {load.kind === "error" ? (
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-muted-foreground">{load.message}</p>
                        <Button variant="outline" size="sm" onClick={() => void fetchStatus()}>
                            Try again
                        </Button>
                    </div>
                ) : (
                    <Skeleton className="h-24 w-full" />
                )}
            </Section>
        )
    }
    const saved = load.data

    /** The token, zone and remember choice of a request; a saved token is used when the field is empty. */
    const request = (): CloudflareRequest => {
        const body: CloudflareRequest = {}
        if (token.trim()) body.token = token.trim()
        if (zoneId.trim()) body.zone_id = zoneId.trim()
        if (remember && token.trim()) body.remember = true
        return body
    }

    const runPreview = async () => {
        setBusy("preview")
        setError("")
        setResult(null)
        setVerifyNote("")
        try {
            const next = await API.adminPreviewCloudflareDns(domainId, request())
            setPreview(next)
            setSelected(new Set(next.actions.filter(selectable).map((a) => a.id)))
            if (next.remembered !== saved.remembered || (remember && token.trim())) void fetchStatus()
        } catch (e) {
            setPreview(null)
            setError(apiErrorMessage(e, "Could not read the Cloudflare zone"))
        } finally {
            setBusy(null)
        }
    }

    const runApply = async () => {
        if (!preview || selected.size === 0) return
        setBusy("apply")
        setError("")
        try {
            const applied = await API.adminApplyCloudflareDns(domainId, { ...request(), action_ids: [...selected] })
            setResult(applied)
            setPreview(null)
            const s = applied.summary
            const clean = s.failed === 0 && s.stale === 0 && s.conflict === 0
            toast({
                variant: clean ? undefined : "destructive",
                title: clean ? "DNS records updated" : "Some records weren't changed",
                description: clean ? "Checking the records again…" : "See the results below.",
            })
            if (applied.remembered !== saved.remembered) void fetchStatus()
            // the new records: Verify and the mail-services check again (Cloudflare usually answers with them at once)
            setVerifyNote("Checking the records again…")
            try {
                const { data } = await API.verifyDomain(domainId)
                setVerifyNote(
                    data?.success === false
                        ? data.message || "Verify didn't run."
                        : data?.result?.status
                          ? `Records checked again: the domain is ${String(data.result.status).toLowerCase()}. A record that still shows as missing usually appears within a minute; check again then.`
                          : "Records checked again."
                )
            } catch (e) {
                setVerifyNote(apiErrorMessage(e, "Couldn't check the records again; use Verify DNS records in a minute."))
            }
            onApplied()
        } catch (e) {
            setError(apiErrorMessage(e, "Could not apply the changes"))
        } finally {
            setBusy(null)
        }
    }

    const forget = async () => {
        setBusy("forget")
        try {
            setLoad({ kind: "ready", data: await API.adminForgetCloudflareDns(domainId) })
            toast({ title: "Saved token forgotten", description: `AirSend no longer keeps a Cloudflare token for ${domainName}.` })
        } catch (e) {
            toast({ variant: "destructive", title: TITLE, description: apiErrorMessage(e, "Could not forget the token") })
        } finally {
            setBusy(null)
        }
    }

    const canPreview = !!token.trim() || saved.remembered

    return (
        <Section
            title={
                <span className="flex flex-wrap items-center gap-2">
                    {TITLE}
                    {saved.remembered && <Pill tone="green">Token saved</Pill>}
                </span>
            }
            description={description}
            flush
        >
            <div className="space-y-4 p-5">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <div className="space-y-2">
                        <Label htmlFor="cf-token" className="text-xs">
                            Cloudflare API token
                        </Label>
                        <Input
                            id="cf-token"
                            type="password"
                            autoComplete="off"
                            spellCheck={false}
                            value={token}
                            onChange={(e) => setToken(e.target.value)}
                            placeholder={saved.remembered ? "Leave empty to use the saved token" : "Paste the token"}
                            disabled={busy !== null}
                        />
                        <div className="flex items-start gap-2">
                            <Checkbox id="cf-remember" checked={remember} onCheckedChange={(v) => setRemember(v === true)} disabled={busy !== null} className="mt-0.5" />
                            <div className="space-y-0.5">
                                <Label htmlFor="cf-remember" className="cursor-pointer text-sm font-normal">
                                    Remember the token for {domainName}
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    Stored encrypted and used only for this domain&apos;s DNS; you can forget it any time. Otherwise it is used for this request and
                                    not kept.
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-1.5 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
                        <p className="font-medium text-foreground">Create a token</p>
                        <ol className="list-decimal space-y-1 pl-4">
                            <li>
                                In Cloudflare, open{" "}
                                <a href={CREATE_TOKEN_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 underline underline-offset-4 hover:text-foreground">
                                    My Profile → API Tokens
                                    <ExternalLink className="h-3 w-3" />
                                </a>{" "}
                                and choose Create Token → &ldquo;Edit zone DNS&rdquo;.
                            </li>
                            <li>
                                Permission: <span className="font-medium text-foreground">Zone → DNS → Edit</span>.
                            </li>
                            <li>
                                Zone resources: Include → Specific zone → <span className="font-mono text-foreground">{domainName}</span> (or its parent zone).
                            </li>
                        </ol>
                    </div>
                </div>

                {saved.remembered && (
                    <div className="flex flex-col gap-2 rounded-lg border border-border/70 px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-muted-foreground">
                            A token is saved for this domain
                            {saved.zone && (
                                <>
                                    {" "}
                                    (zone <span className="font-mono text-foreground">{saved.zone.name}</span>)
                                </>
                            )}
                            {saved.last_used_at && <> · last used {moment(saved.last_used_at).fromNow()}</>}. Stored encrypted.
                        </p>
                        <Button variant="ghost" size="sm" onClick={() => void forget()} disabled={busy !== null} className="self-start sm:self-auto">
                            {busy === "forget" && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                            Forget saved token
                        </Button>
                    </div>
                )}

                <div className="space-y-2">
                    <button type="button" className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground" onClick={() => setAdvanced((v) => !v)}>
                        {advanced ? "Hide zone ID" : "Token can't list zones? Enter the zone ID"}
                    </button>
                    {advanced && (
                        <div className="space-y-1 sm:w-96">
                            <Label htmlFor="cf-zone" className="text-xs">
                                Zone ID (optional)
                            </Label>
                            <Input
                                id="cf-zone"
                                value={zoneId}
                                onChange={(e) => setZoneId(e.target.value)}
                                placeholder="32 characters, from the zone's Overview page"
                                spellCheck={false}
                                className="font-mono text-xs"
                                disabled={busy !== null}
                            />
                        </div>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" onClick={() => void runPreview()} disabled={!canPreview || busy !== null}>
                        {busy === "preview" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Wand2 className="mr-1.5 h-3.5 w-3.5" />}
                        {preview || result ? "Preview again" : "Preview changes"}
                    </Button>
                    <span className="text-xs text-muted-foreground">Works before the domain is verified. MTA-STS records are added once it is verified and MTA-STS is on.</span>
                </div>

                {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}
            </div>

            {preview && (
                <PreviewTable
                    preview={preview}
                    selected={selected}
                    onToggle={(id, on) =>
                        setSelected((prev) => {
                            const next = new Set(prev)
                            if (on) next.add(id)
                            else next.delete(id)
                            return next
                        })
                    }
                    applying={busy === "apply"}
                    onApply={() => void runApply()}
                    onCancel={() => setPreview(null)}
                />
            )}

            {result && <ApplyResults result={result} verifyNote={verifyNote} onPreviewAgain={() => void runPreview()} busy={busy !== null} canPreview={canPreview} />}
        </Section>
    )
}

function Warnings({ warnings }: { warnings: CloudflarePlanWarning[] }) {
    if (warnings.length === 0) return null
    return (
        <ul className="space-y-1.5">
            {warnings.map((w, i) => (
                <li key={`${w.code}-${w.name ?? ""}-${i}`} className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                    <span>{w.message}</span>
                </li>
            ))}
        </ul>
    )
}

function PreviewTable({
    preview,
    selected,
    onToggle,
    applying,
    onApply,
    onCancel,
}: {
    preview: CloudflarePreview
    selected: Set<string>
    onToggle: (id: string, on: boolean) => void
    applying: boolean
    onApply: () => void
    onCancel: () => void
}) {
    const s = preview.summary
    const proxied = new Set(preview.warnings.filter((w) => w.code === "proxied" && w.name).map((w) => w.name!.toLowerCase()))
    const nothingToDo = preview.actions.every((a) => !selectable(a))
    return (
        <div className="border-t border-border/70">
            <div className="space-y-3 px-5 pt-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium">Preview</span>
                    <span className="text-muted-foreground">
                        zone <span className="font-mono text-foreground">{preview.zone.name}</span>
                        {preview.zone.status && preview.zone.status !== "active" && <> ({preview.zone.status})</>}
                    </span>
                    {s.create > 0 && <Pill tone="blue">{s.create} to create</Pill>}
                    {s.update > 0 && <Pill tone="amber">{s.update} to update</Pill>}
                    {s.noop > 0 && <Pill>{s.noop} already right</Pill>}
                    {s.conflict > 0 && <Pill tone="red">{s.conflict === 1 ? "1 conflict" : `${s.conflict} conflicts`}</Pill>}
                </div>
                <Warnings warnings={preview.warnings} />
            </div>
            <div className="mt-3 overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="w-10 pl-5">
                                <span className="sr-only">Apply</span>
                            </TableHead>
                            <TableHead>Change</TableHead>
                            <TableHead>Record</TableHead>
                            <TableHead className="pr-5">Value</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {preview.actions.map((a) => {
                            const op = OP[a.op] ?? OP.noop
                            const isSpfMerge = a.key === "SPF" && a.op === "update"
                            return (
                                <TableRow key={a.id} className="align-top hover:bg-transparent">
                                    <TableCell className="pl-5">
                                        {selectable(a) && (
                                            <Checkbox
                                                checked={selected.has(a.id)}
                                                onCheckedChange={(v) => onToggle(a.id, v === true)}
                                                aria-label={`${op.label} ${a.type} ${a.name}`}
                                                disabled={applying}
                                            />
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap gap-1">
                                            <Pill tone={op.tone}>{op.label}</Pill>
                                            {isSpfMerge && <Pill tone="violet">SPF merge</Pill>}
                                            {proxied.has(a.name.toLowerCase()) && <Pill tone="amber">Proxied → DNS only</Pill>}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-1.5">
                                            <Pill>{a.type}</Pill>
                                            <span className="break-all font-mono text-xs">{a.name}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="pr-5">
                                        <div className="max-w-[560px] space-y-1 text-xs">
                                            {a.current && (a.op === "update" || a.op === "conflict") && (
                                                <p className="break-all font-mono text-muted-foreground">
                                                    <span className="mr-1 font-sans font-medium">Now:</span>
                                                    <span className={a.op === "update" ? "line-through decoration-muted-foreground/60" : undefined}>{a.current}</span>
                                                </p>
                                            )}
                                            {a.op !== "conflict" && (
                                                <p className="break-all font-mono">
                                                    {a.op === "update" && (
                                                        <span className="mr-1 font-sans font-medium">
                                                            <ArrowRight className="mr-0.5 inline h-3 w-3" />
                                                            {isSpfMerge ? "Merged:" : "New:"}
                                                        </span>
                                                    )}
                                                    {written(a)}
                                                </p>
                                            )}
                                            <p className={a.op === "conflict" ? "text-red-700 dark:text-red-400" : "text-muted-foreground"}>
                                                {a.reason}
                                                {a.op === "conflict" && " Fix it in Cloudflare, then preview again."}
                                            </p>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            )
                        })}
                    </TableBody>
                </Table>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-border/70 px-5 py-3">
                {nothingToDo ? (
                    <p className="text-sm text-muted-foreground">Nothing to change: the zone already has what AirSend can add.</p>
                ) : (
                    <Button size="sm" onClick={onApply} disabled={applying || selected.size === 0}>
                        {applying && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                        Apply selected ({selected.size})
                    </Button>
                )}
                <Button variant="ghost" size="sm" onClick={onCancel} disabled={applying}>
                    Close preview
                </Button>
            </div>
        </div>
    )
}

function ApplyResults({
    result,
    verifyNote,
    onPreviewAgain,
    busy,
    canPreview,
}: {
    result: CloudflareApply
    verifyNote: string
    onPreviewAgain: () => void
    busy: boolean
    canPreview: boolean
}) {
    const s = result.summary
    const again = s.stale > 0 || result.not_previewed.length > 0
    return (
        <div className="border-t border-border/70">
            <div className="flex flex-wrap items-center gap-2 px-5 pt-4 text-xs">
                <span className="font-medium">Results</span>
                {(Object.keys(RESULT) as CloudflareApplyStatus[])
                    .filter((k) => (s[k] ?? 0) > 0)
                    .map((k) => (
                        <Pill key={k} tone={RESULT[k].tone}>
                            {s[k]} {RESULT[k].label.toLowerCase()}
                        </Pill>
                    ))}
            </div>
            <div className="mt-3 overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="pl-5">Record</TableHead>
                            <TableHead>Result</TableHead>
                            <TableHead className="pr-5">Details</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {result.results.map((r) => {
                            const meta = RESULT[r.status] ?? RESULT.failed
                            return (
                                <TableRow key={r.id} className="hover:bg-transparent">
                                    <TableCell className="pl-5">
                                        <div className="flex items-center gap-1.5">
                                            {r.type && <Pill>{r.type}</Pill>}
                                            <span className="break-all font-mono text-xs">{r.name ?? r.key}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Pill tone={meta.tone}>{meta.label}</Pill>
                                    </TableCell>
                                    <TableCell className="pr-5 text-xs text-muted-foreground">{r.message}</TableCell>
                                </TableRow>
                            )
                        })}
                    </TableBody>
                </Table>
            </div>
            <div className="space-y-3 border-t border-border/70 px-5 py-3">
                <Warnings warnings={result.warnings} />
                {result.not_previewed.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                        {result.not_previewed.length === 1 ? "One more record is" : `${result.not_previewed.length} more records are`} needed that weren&apos;t in the preview:
                        preview again to see and apply {result.not_previewed.length === 1 ? "it" : "them"}.
                    </p>
                )}
                {verifyNote && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {verifyNote.endsWith("…") && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {verifyNote}
                    </p>
                )}
                {again && (
                    <Button variant="outline" size="sm" onClick={onPreviewAgain} disabled={busy || !canPreview}>
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                        Preview again
                    </Button>
                )}
            </div>
        </div>
    )
}
