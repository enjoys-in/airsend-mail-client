"use client"
/* eslint-disable @next/next/no-img-element -- SVG logos as data: URLs and the hosted BIMI logo; <img> never runs scripts in them */

import * as React from "react"
import moment from "moment"
import { Check, Circle, Loader2, RefreshCw, Trash2, Upload, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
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
import { Pill, Section } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { apiErrorMessage, httpStatusOf, type BimiCheck, type BimiState, type BimiValidation } from "@/lib/types/domain-tools"
import { CopyValue, RECORD_STATE } from "./mail-service-records"

const TITLE = "Brand logo (BIMI)"
const DESCRIPTION = "Show your logo next to your mail in inboxes that support BIMI. AirSend checks and hosts the logo and gives you the DNS record."

type Load = { kind: "loading" } | { kind: "unsupported" } | { kind: "error"; message: string } | { kind: "ready"; data: BimiState }

/** A logo picked in this session: the file, its text, and the API's check. */
interface Candidate {
    file: File
    svg: string
    check: BimiCheck
}

/** An SVG shown as an image: <img> never runs scripts inside it. */
const svgSrc = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`

/** The logo as inboxes show it: a round and a square avatar next to a sender line. */
function InboxPreview({ src, brand }: { src: string | null; brand: string }) {
    // the source that failed to load (the hosted URL answers 404 until the domain is verified)
    const [brokenSrc, setBrokenSrc] = React.useState<string | null>(null)
    const image = src && brokenSrc !== src ? <img src={src} alt="" className="h-full w-full object-contain" onError={() => setBrokenSrc(src)} /> : null
    const fallback = <span className="text-sm font-medium text-muted-foreground">{brand.charAt(0).toUpperCase()}</span>
    return (
        <div className="space-y-2">
            {(["rounded-full", "rounded-lg"] as const).map((shape) => (
                <div key={shape} className="flex items-center gap-3 rounded-lg border border-border/70 bg-background px-3 py-2">
                    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-border/70 bg-white", shape)}>
                        {image ?? fallback}
                    </span>
                    <div className="min-w-0 text-xs">
                        <p className="truncate font-medium">{brand}</p>
                        <p className="truncate text-muted-foreground">Your order has shipped · Here&apos;s what happens next</p>
                    </div>
                    <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{shape === "rounded-full" ? "Round" : "Square"}</span>
                </div>
            ))}
        </div>
    )
}

function Failures({ validation }: { validation: BimiValidation }) {
    if (validation.ok) {
        return (
            <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                Meets the BIMI SVG rules ({kb(validation.size)}).
            </p>
        )
    }
    return (
        <ul className="space-y-1">
            {validation.failures.map((f, i) => (
                <li key={`${f.rule}-${i}`} className="flex items-start gap-2 text-xs">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                    <span>
                        <code className="mr-1.5 rounded bg-muted px-1 font-mono text-[11px]">{f.rule}</code>
                        {f.message}
                    </span>
                </li>
            ))}
        </ul>
    )
}

function CheckItem({ ok, label, detail }: { ok: boolean | null; label: React.ReactNode; detail?: React.ReactNode }) {
    return (
        <li className="flex items-start gap-2 text-xs">
            {ok === null ? (
                <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            ) : ok ? (
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
                <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
            )}
            <span>
                <span className={ok === false ? "text-foreground" : undefined}>{label}</span>
                {detail && <span className="block text-muted-foreground">{detail}</span>}
            </span>
        </li>
    )
}

/**
 * BIMI for one domain (docs/domain-tools.md § 3): upload and check the SVG (each failing rule, and a fixed copy to use
 * when one is offered), an inbox-style preview, the optional VMC/CMC URL, the DNS record with its live status and the
 * prerequisites. Hidden on an older API (404).
 */
export function BimiCard({ domainId, refreshKey }: { domainId: string; refreshKey?: number }) {
    const { toast } = useToast()
    const [load, setLoad] = React.useState<Load>({ kind: "loading" })
    const [candidate, setCandidate] = React.useState<Candidate | null>(null)
    const [useFixed, setUseFixed] = React.useState(false)
    const [vmc, setVmc] = React.useState("")
    const [busy, setBusy] = React.useState<"check" | "validate" | "save" | "vmc" | "remove" | null>(null)
    const [error, setError] = React.useState("")
    const [confirmRemove, setConfirmRemove] = React.useState(false)
    // what was saved in this session, to preview it while the hosted URL isn't served (domain not verified)
    const [savedSvg, setSavedSvg] = React.useState<string | null>(null)
    const fileRef = React.useRef<HTMLInputElement>(null)

    const fetchState = React.useCallback(async (manual = false) => {
        if (manual) setBusy("check")
        try {
            const data = await API.adminGetDomainBimi(domainId)
            setLoad({ kind: "ready", data })
            setVmc(data.vmc_url ?? "")
        } catch (e) {
            if (httpStatusOf(e) === 404) setLoad({ kind: "unsupported" })
            else {
                setLoad((prev) => (prev.kind === "ready" ? prev : { kind: "error", message: apiErrorMessage(e, "Could not load the BIMI settings") }))
                if (manual) toast({ variant: "destructive", title: TITLE, description: apiErrorMessage(e, "Could not check again") })
            }
        } finally {
            if (manual) setBusy(null)
        }
    }, [domainId, toast])

    React.useEffect(() => {
        void fetchState()
    }, [fetchState, refreshKey])

    if (load.kind === "unsupported") return null
    if (load.kind !== "ready") {
        return (
            <Section title={TITLE} description={DESCRIPTION}>
                {load.kind === "error" ? (
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-muted-foreground">{load.message}</p>
                        <Button variant="outline" size="sm" onClick={() => void fetchState(true)}>
                            Try again
                        </Button>
                    </div>
                ) : (
                    <Skeleton className="h-32 w-full" />
                )}
            </Section>
        )
    }
    const data = load.data

    const pickFile = async (file: File | undefined) => {
        if (!file) return
        setError("")
        setBusy("validate")
        try {
            const [svg, check] = await Promise.all([file.text(), API.adminValidateDomainBimi(domainId, file)])
            setCandidate({ file, svg, check })
            setUseFixed(false)
        } catch (e) {
            setCandidate(null)
            setError(apiErrorMessage(e, "Could not check the logo"))
        } finally {
            setBusy(null)
            if (fileRef.current) fileRef.current.value = ""
        }
    }

    const vmcValue = vmc.trim()
    const vmcChanged = vmcValue !== (data.vmc_url ?? "")

    const saveLogo = async () => {
        if (!candidate) return
        setBusy("save")
        setError("")
        try {
            const next = await API.adminSaveDomainBimi(domainId, {
                file: candidate.file,
                use_normalized: useFixed || undefined,
                ...(vmcChanged ? { vmc_url: vmcValue || null } : {}),
            })
            setSavedSvg(useFixed && candidate.check.normalized ? candidate.check.normalized.svg : candidate.svg)
            setCandidate(null)
            setLoad({ kind: "ready", data: next })
            setVmc(next.vmc_url ?? "")
            toast({ title: "Logo saved", description: next.record ? `Now add the TXT record at ${next.record.name}.` : undefined })
        } catch (e) {
            const check = (e as { response?: { data?: { result?: BimiCheck | null } } })?.response?.data?.result
            if (check?.validation) setCandidate((prev) => (prev ? { ...prev, check } : prev))
            setError(apiErrorMessage(e, "Could not save the logo"))
        } finally {
            setBusy(null)
        }
    }

    const saveVmc = async () => {
        setBusy("vmc")
        setError("")
        try {
            const next = await API.adminSaveDomainBimi(domainId, { vmc_url: vmcValue || null })
            setLoad({ kind: "ready", data: next })
            setVmc(next.vmc_url ?? "")
            toast({ title: vmcValue ? "Certificate URL saved" : "Certificate URL removed", description: next.record ? `Update the TXT record at ${next.record.name}.` : undefined })
        } catch (e) {
            setError(apiErrorMessage(e, "Could not save the certificate URL"))
        } finally {
            setBusy(null)
        }
    }

    const removeLogo = async () => {
        setConfirmRemove(false)
        setBusy("remove")
        try {
            const next = await API.adminRemoveDomainBimi(domainId)
            setLoad({ kind: "ready", data: next })
            setSavedSvg(null)
            toast({ title: "Logo removed", description: "Also delete the default._bimi TXT record at your DNS provider." })
        } catch (e) {
            toast({ variant: "destructive", title: TITLE, description: apiErrorMessage(e, "Could not remove the logo") })
        } finally {
            setBusy(null)
        }
    }

    const fixed = candidate?.check.normalized ?? null
    const candidateOk = !!candidate && (candidate.check.validation.ok || (useFixed && !!fixed?.validation.ok))
    const previewSrc = candidate
        ? svgSrc(useFixed && fixed ? fixed.svg : candidate.svg)
        : savedSvg
          ? svgSrc(savedSvg)
          : data.logo?.url ?? null
    const dmarc = data.dmarc
    const policyOk = dmarc.policy === "quarantine" || dmarc.policy === "reject"
    const dnsMeta = data.dns ? RECORD_STATE[data.dns.state] ?? RECORD_STATE.unknown : null

    return (
        <Section
            title={
                <span className="flex flex-wrap items-center gap-2">
                    {TITLE}
                    {data.logo ? <Pill tone={data.ready ? "green" : "amber"}>{data.ready ? "Ready" : "Not ready yet"}</Pill> : <Pill>No logo</Pill>}
                </span>
            }
            description={
                <>
                    {DESCRIPTION}
                    {data.checked_at && <> Checked {moment(data.checked_at).fromNow()}.</>}
                </>
            }
            actions={
                <Button variant="outline" size="sm" onClick={() => void fetchState(true)} disabled={busy !== null}>
                    {busy === "check" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="mr-1.5 h-3.5 w-3.5" />}
                    Check again
                </Button>
            }
            flush
        >
            <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
                <div className="min-w-0 space-y-4">
                    {/* the saved logo */}
                    {data.logo && !candidate && (
                        <div className="flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 space-y-0.5">
                                <p className="font-medium">Saved logo · {kb(data.logo.size)}</p>
                                <p className="flex items-center gap-1 text-muted-foreground">
                                    <span className="break-all font-mono">{data.logo.url}</span>
                                    <CopyValue value={data.logo.url} label="logo URL" />
                                </p>
                                {!data.verified && <p className="text-amber-700 dark:text-amber-400">The logo is served once the domain is verified.</p>}
                            </div>
                            <Button variant="ghost" size="sm" className="self-start text-red-600 hover:text-red-700" onClick={() => setConfirmRemove(true)} disabled={busy !== null}>
                                {busy === "remove" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Trash2 className="mr-1.5 h-3.5 w-3.5" />}
                                Remove logo
                            </Button>
                        </div>
                    )}

                    {/* upload and check */}
                    <div className="space-y-2">
                        <input
                            ref={fileRef}
                            type="file"
                            accept=".svg,image/svg+xml"
                            className="hidden"
                            onChange={(e) => void pickFile(e.target.files?.[0])}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
                                {busy === "validate" ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Upload className="mr-1.5 h-3.5 w-3.5" />}
                                {data.logo ? "Upload a new logo" : "Upload SVG logo"}
                            </Button>
                            <span className="text-xs text-muted-foreground">Square SVG (SVG Tiny PS), 32 KB at most, no scripts or images inside.</span>
                        </div>
                    </div>

                    {candidate && (
                        <div className="space-y-3 rounded-lg border border-border/70 p-3">
                            <p className="text-xs font-medium">
                                {candidate.file.name} · {kb(candidate.check.validation.size)}
                            </p>
                            <Failures validation={candidate.check.validation} />
                            {fixed && (
                                <div className="space-y-2 border-t border-border/70 pt-3">
                                    <p className="text-xs">
                                        AirSend can fix it: version and profile set, scripts and external references removed, a title added, the canvas made square.
                                        Colours and shapes aren&apos;t changed.
                                    </p>
                                    <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
                                        {[
                                            { label: "Before", svg: candidate.svg },
                                            { label: "After", svg: fixed.svg },
                                        ].map((p) => (
                                            <figure key={p.label} className="space-y-1">
                                                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-white p-2">
                                                    <img src={svgSrc(p.svg)} alt={`${p.label}: logo`} className="max-h-full max-w-full" />
                                                </div>
                                                <figcaption className="text-center text-[11px] text-muted-foreground">{p.label}</figcaption>
                                            </figure>
                                        ))}
                                    </div>
                                    {!fixed.validation.ok && (
                                        <div className="space-y-1">
                                            <p className="text-xs text-muted-foreground">The fixed version still doesn&apos;t pass:</p>
                                            <Failures validation={fixed.validation} />
                                        </div>
                                    )}
                                    {fixed.validation.ok && (
                                        <Button variant={useFixed ? "secondary" : "outline"} size="sm" onClick={() => setUseFixed((v) => !v)} disabled={busy !== null}>
                                            {useFixed ? <Check className="mr-1.5 h-3.5 w-3.5" /> : null}
                                            {useFixed ? "Using the fixed version" : "Use fixed version"}
                                        </Button>
                                    )}
                                </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                                <Button size="sm" onClick={() => void saveLogo()} disabled={!candidateOk || busy !== null}>
                                    {busy === "save" && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                                    Save logo
                                </Button>
                                <Button variant="ghost" size="sm" onClick={() => setCandidate(null)} disabled={busy !== null}>
                                    Cancel
                                </Button>
                                {!candidateOk && <span className="text-xs text-muted-foreground">Fix the file (or use the fixed version) to save it.</span>}
                            </div>
                        </div>
                    )}

                    {/* VMC / CMC */}
                    <div className="space-y-1.5">
                        <Label htmlFor="bimi-vmc" className="text-xs">
                            VMC or CMC certificate URL (optional)
                        </Label>
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <Input
                                id="bimi-vmc"
                                value={vmc}
                                onChange={(e) => setVmc(e.target.value)}
                                placeholder="https://…/certificate.pem"
                                spellCheck={false}
                                className="font-mono text-xs sm:max-w-md"
                                disabled={busy !== null}
                            />
                            {data.logo && !candidate && vmcChanged && (
                                <Button size="sm" variant="outline" onClick={() => void saveVmc()} disabled={busy !== null}>
                                    {busy === "vmc" && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                                    {vmcValue ? "Save URL" : "Remove URL"}
                                </Button>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Gmail and Apple Mail show the logo only with a Verified Mark Certificate (or Common Mark Certificate) from a certificate authority.
                            {!data.logo && " Saved with the logo."}
                        </p>
                    </div>

                    {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}
                </div>

                <div className="space-y-2">
                    <p className="text-xs font-medium">In the inbox</p>
                    <InboxPreview src={previewSrc} brand={candidate?.check.validation.title || data.domain} />
                    {candidate && <p className="text-[11px] text-muted-foreground">Preview of the file you picked (not saved yet).</p>}
                </div>
            </div>

            {/* the DNS record */}
            {data.record && (
                <div className="space-y-2 border-t border-border/70 px-5 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-medium">DNS record</p>
                        {dnsMeta && <Pill tone={dnsMeta.tone}>{dnsMeta.label}</Pill>}
                    </div>
                    <div className="grid gap-1 text-xs sm:grid-cols-[80px_minmax(0,1fr)]">
                        <span className="text-muted-foreground">Type</span>
                        <span className="font-mono">{data.record.type}</span>
                        <span className="text-muted-foreground">Name</span>
                        <span className="flex items-center gap-1 font-mono">
                            <span className="break-all">{data.record.name}</span>
                            <CopyValue value={data.record.name} label="record name" />
                        </span>
                        <span className="text-muted-foreground">Value</span>
                        <span className="flex items-center gap-1 font-mono">
                            <span className="break-all">{data.record.value}</span>
                            <CopyValue value={data.record.value} label="record value" />
                        </span>
                    </div>
                    {data.dns?.message && (
                        <p className={cn("text-xs", data.dns.state === "wrong" ? "text-red-700 dark:text-red-400" : data.dns.state === "missing" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
                            {data.dns.message}
                        </p>
                    )}
                    {data.dns?.found && data.dns.state !== "ok" && (
                        <p className="break-all text-xs text-muted-foreground">
                            Found now: <span className="font-mono">{data.dns.found}</span>
                        </p>
                    )}
                </div>
            )}

            {/* prerequisites */}
            <div className="grid gap-5 border-t border-border/70 px-5 py-4 md:grid-cols-2">
                <div className="space-y-2">
                    <p className="text-xs font-medium">Before the logo shows</p>
                    <ul className="space-y-1.5">
                        <CheckItem ok={data.verified} label="Domain verified" />
                        <CheckItem ok={!!data.logo} label="Logo saved" />
                        <CheckItem ok={data.logo ? data.https : null} label="Logo served over https" />
                        <CheckItem ok={data.dns ? data.dns.state === "ok" : null} label="BIMI record published" />
                        <CheckItem
                            ok={dmarc.record ? policyOk : false}
                            label="DMARC at p=quarantine or p=reject"
                            detail={dmarc.record ? <span className="break-all font-mono">{dmarc.record}</span> : undefined}
                        />
                        <CheckItem ok={dmarc.record ? dmarc.pct === null || dmarc.pct === 100 : null} label="DMARC applies to all mail (pct=100 or no pct)" />
                        <CheckItem ok={dmarc.record ? dmarc.subdomain_policy !== "none" : null} label="Subdomains enforced too (sp isn't none)" />
                    </ul>
                    <p className={cn("text-xs", dmarc.ok ? "text-muted-foreground" : "text-amber-700 dark:text-amber-400")}>{dmarc.message}</p>
                </div>
                <div className="space-y-2">
                    <p className="text-xs font-medium">Inboxes</p>
                    <ul className="space-y-1.5">
                        {data.receivers.map((r) => (
                            <li key={r.receiver} className="text-xs">
                                <span className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-medium">{r.receiver}</span>
                                    {r.certificate_required ? (
                                        <Pill tone={data.vmc_url ? "green" : "amber"}>{data.vmc_url ? "Certificate URL saved" : "Needs a certificate"}</Pill>
                                    ) : (
                                        <Pill>No certificate needed</Pill>
                                    )}
                                </span>
                                <span className="block text-muted-foreground">{r.note}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Remove the logo?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Its URL stops answering at once, so inboxes stop showing it. Delete the default._bimi TXT record at your DNS provider too.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction className="bg-red-600 text-white hover:bg-red-700" onClick={() => void removeLogo()}>
                            Remove logo
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Section>
    )
}
