"use client"

import * as React from "react"
import { AlertTriangle, Check, Copy, ExternalLink, Globe, Loader2, Lock, Pencil, RefreshCw, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { Pill, Section } from "@/components/h-panel/kit"
import { cn } from "@/lib/utils"
import { STATUS_META, cleanHostname, hostnameProblem, type WebDomainState } from "../_lib/types"

function CopyValue({ value, label }: { value: string; label: string }) {
    const [copied, setCopied] = React.useState(false)
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            aria-label={`Copy ${label}`}
            onClick={() => {
                void navigator.clipboard?.writeText(value).then(() => {
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1500)
                })
            }}
        >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
        </Button>
    )
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
    return (
        <li className="flex gap-3">
            <span
                className={cn(
                    "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-medium",
                    done ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-muted text-foreground"
                )}
            >
                {done ? <Check className="h-3.5 w-3.5" /> : n}
            </span>
            <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm font-medium">{title}</p>
                {children}
            </div>
        </li>
    )
}

/** The record name without the domain (what providers that append the zone want): from the verified domains behind the suggestions. */
function relativeName(host: string, suggestions: string[]): string {
    const zones = suggestions.map((s) => s.replace(/^[^.]+\./, "")).sort((a, b) => b.length - a.length)
    const zone = zones.find((z) => host.endsWith(`.${z}`))
    return zone ? host.slice(0, -(zone.length + 1)) : host.split(".")[0]
}

/** What the host points at: one name, or (a flattened record) a comma-separated list of addresses. */
function FoundTargets({ found }: { found: string }) {
    const items = found
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean)
    if (items.length <= 1) return <span className="font-mono">{items[0] ?? found}</span>
    return (
        <span className="inline-flex flex-wrap gap-1 align-middle">
            {items.map((v) => (
                <span key={v} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                    {v}
                </span>
            ))}
        </span>
    )
}

function formatChecked(iso: string | null): string | null {
    if (!iso) return null
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? null : d.toLocaleString()
}

/** The address input with the org's suggestions as one-click choices. */
function HostnameForm({
    state,
    initial,
    saving,
    onSave,
    onCancel,
}: {
    state: WebDomainState
    initial?: string
    saving: boolean
    onSave: (hostname: string) => void
    onCancel?: () => void
}) {
    const [value, setValue] = React.useState(initial ?? "")
    const [touched, setTouched] = React.useState(false)
    const cleaned = cleanHostname(value)
    const problem = hostnameProblem(cleaned)

    const submit = (host: string) => {
        setTouched(true)
        if (hostnameProblem(host)) return
        onSave(host)
    }

    return (
        <div className="space-y-4">
            {state.suggestions.length > 0 && (
                <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Suggested from your verified domains</p>
                    <div className="flex flex-wrap gap-2">
                        {state.suggestions.map((s) => (
                            <Button key={s} type="button" variant="outline" size="sm" className="font-mono text-xs" disabled={saving} onClick={() => submit(s)}>
                                <Globe className="mr-1.5 h-3.5 w-3.5" />
                                {s}
                            </Button>
                        ))}
                    </div>
                </div>
            )}
            <form
                className="space-y-2"
                onSubmit={(e) => {
                    e.preventDefault()
                    submit(cleaned)
                }}
            >
                <Label htmlFor="web-address-host">{state.suggestions.length > 0 ? "Or type another address" : "Address"}</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                        id="web-address-host"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        onBlur={() => value && setTouched(true)}
                        placeholder="webmail.yourcompany.com"
                        autoComplete="off"
                        spellCheck={false}
                        className="font-mono sm:max-w-sm"
                        aria-invalid={touched && !!problem}
                    />
                    <div className="flex gap-2">
                        <Button type="submit" disabled={saving || !value.trim()}>
                            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {initial ? "Save address" : "Connect"}
                        </Button>
                        {onCancel && (
                            <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
                                Cancel
                            </Button>
                        )}
                    </div>
                </div>
                {touched && problem ? (
                    <p className="text-xs text-red-600 dark:text-red-400">{problem}</p>
                ) : (
                    <p className="text-xs text-muted-foreground">It must be under a domain this organization has verified in Domains.</p>
                )}
            </form>
        </div>
    )
}

export function AddressSection({
    state,
    busy,
    onSave,
    onVerify,
    onRemove,
}: {
    state: WebDomainState
    busy: "save" | "verify" | "remove" | null
    onSave: (hostname: string) => Promise<boolean>
    onVerify: () => void
    onRemove: () => Promise<boolean>
}) {
    const [editing, setEditing] = React.useState(false)
    const [confirmRemove, setConfirmRemove] = React.useState(false)
    const host = state.hostname
    const meta = STATUS_META[state.status]
    // An address that worked and then broke (status "error") keeps being served: it can still be opened
    const served = state.served
    const checked = formatChecked(state.dns.checked_at)

    if (!host) {
        return (
            <Section
                title="Webmail address"
                description="Open AirSend webmail at your own address, such as webmail.yourcompany.com, with your logo on the sign-in page."
            >
                <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                    <HostnameForm state={state} saving={busy === "save"} onSave={(h) => void onSave(h)} />
                    <ol className="space-y-2 rounded-lg bg-muted/40 p-4 text-xs text-muted-foreground">
                        <li>1. Choose an address under one of your verified domains.</li>
                        <li>
                            2. Add one DNS record: <span className="font-mono">CNAME</span> to <span className="font-mono">{state.cname_target}</span>.
                        </li>
                        <li>3. HTTPS is set up automatically. Your people sign in there with their usual AirSend address and password.</li>
                    </ol>
                </div>
            </Section>
        )
    }

    return (
        <Section
            title={
                <span className="flex flex-wrap items-center gap-2">
                    <span className="font-mono">{host}</span>
                    <Pill tone={meta.tone}>{meta.label}</Pill>
                </span>
            }
            description="Your organization's webmail address."
            actions={
                <>
                    <Button variant="outline" size="sm" onClick={onVerify} disabled={busy !== null}>
                        {busy === "verify" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
                        Check again
                    </Button>
                    {served && (
                        <Button variant="outline" size="sm" asChild>
                            <a href={`https://${host}/v2`} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                                Open
                            </a>
                        </Button>
                    )}
                </>
            }
        >
            <div className="space-y-5">
                {state.status === "error" && (
                    <div className="flex gap-3 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                        <div className="space-y-1">
                            <p className="font-medium text-red-700 dark:text-red-400">
                                {served ? "The DNS record isn't right any more" : "The DNS record isn't right yet"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {state.dns.message || `${host} must be a CNAME to ${state.cname_target}.`}
                                {state.dns.found && !state.dns.message && (
                                    <>
                                        {" "}
                                        It points to <FoundTargets found={state.dns.found} /> now.
                                    </>
                                )}
                                {served && " Your webmail still opens there for now; fix the record so it keeps working."}
                            </p>
                        </div>
                    </div>
                )}

                <ol className="space-y-5">
                    <Step n={1} title="Add this record at your DNS provider" done={state.dns.ok}>
                        <div className="overflow-x-auto rounded-lg border border-border/70">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-muted/40 text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2 font-medium">Type</th>
                                        <th className="px-3 py-2 font-medium">Name / Host</th>
                                        <th className="px-3 py-2 font-medium">Value / Target</th>
                                        <th className="px-3 py-2 font-medium">TTL</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr className="border-t border-border/70">
                                        <td className="px-3 py-2 font-mono">CNAME</td>
                                        <td className="px-3 py-2">
                                            <span className="flex items-center gap-1 font-mono">
                                                {host}
                                                <CopyValue value={host} label="host name" />
                                            </span>
                                        </td>
                                        <td className="px-3 py-2">
                                            <span className="flex items-center gap-1 font-mono">
                                                {state.cname_target}
                                                <CopyValue value={state.cname_target} label="target" />
                                            </span>
                                        </td>
                                        <td className="px-3 py-2 text-muted-foreground">Auto</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Some providers add your domain to the name themselves: then enter only{" "}
                            <span className="font-mono">{relativeName(host, state.suggestions)}</span>. If the record is proxied (Cloudflare&apos;s orange
                            cloud), switch it to DNS only.
                        </p>
                    </Step>

                    <Step n={2} title="Wait for DNS" done={state.dns.ok}>
                        <p className="text-xs text-muted-foreground">
                            {state.dns.ok
                                ? "The record is in place."
                                : "New records usually show up within minutes, sometimes a few hours. Press Check again after you add it."}
                            {checked && <> Last checked {checked}.</>}
                            {state.dns.found && (
                                <span className="mt-1.5 flex flex-wrap items-center gap-1">
                                    {state.dns.ok ? "Points to" : "Found now:"} <FoundTargets found={state.dns.found} />
                                </span>
                            )}
                        </p>
                    </Step>

                    <Step n={3} title="Open your webmail" done={served}>
                        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>
                                HTTPS is set up automatically. The very first visit can take a few seconds while the certificate is issued.
                                {served && (
                                    <>
                                        {" "}
                                        <a className="font-medium text-foreground underline underline-offset-4" href={`https://${host}/v2`} target="_blank" rel="noopener noreferrer">
                                            https://{host}
                                        </a>
                                    </>
                                )}
                            </span>
                        </p>
                    </Step>
                </ol>

                <div className="border-t border-border/70 pt-4">
                    {editing ? (
                        <HostnameForm
                            state={state}
                            initial={host}
                            saving={busy === "save"}
                            onSave={async (h) => {
                                if (h === host || (await onSave(h))) setEditing(false)
                            }}
                            onCancel={() => setEditing(false)}
                        />
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            <Button variant="ghost" size="sm" onClick={() => setEditing(true)} disabled={busy !== null}>
                                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                                Change address
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400"
                                onClick={() => setConfirmRemove(true)}
                                disabled={busy !== null}
                            >
                                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                Remove
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Remove {host}?</AlertDialogTitle>
                        <AlertDialogDescription>
                            The address stops working immediately: anyone who opens it gets an error instead of the sign-in page. Your people can still sign
                            in at AirSend&apos;s own address. Your login branding is kept, and you can delete the CNAME record afterwards.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={busy === "remove"}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-600 text-white hover:bg-red-700"
                            disabled={busy === "remove"}
                            onClick={async (e) => {
                                e.preventDefault()
                                if (await onRemove()) setConfirmRemove(false)
                            }}
                        >
                            {busy === "remove" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Remove address
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Section>
    )
}
