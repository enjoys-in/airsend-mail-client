"use client"

import React, { Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import {
    AlertCircle,
    ArrowLeftRight,
    Bot,
    CalendarDays,
    CheckCircle2,
    Globe,
    KeyRound,
    Loader2,
    Mail,
    ShieldCheck,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { LogoImage } from "@/components/logo-image"
import { McpApi, type McpConsentRequest, errorMessage, isUnauthorized, signInUrl } from "@/lib/api/mcp"

/**
 * OAuth consent for MCP clients (Claude, ChatGPT, ...): airsend-api's /oauth/authorize sends the
 * browser here with ?request_id=. Signed out → login, then back here. Allow/Deny → airsend-api
 * answers with the client's redirect URL (with a code, or access_denied).
 */
export default function Page() {
    return (
        <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-8 text-slate-900 dark:bg-[#0c0e12] dark:text-neutral-100 md:p-10">
            {/* Ambient radial glow matching the v2 SaaS aesthetic */}
            <div className="pointer-events-none fixed inset-0 overflow-hidden">
                <div className="absolute -top-[18%] left-1/2 h-[520px] w-[780px] -translate-x-1/2 rounded-full bg-gradient-to-b from-[#5a61ff]/20 via-indigo-500/10 to-transparent blur-[130px] dark:from-[#5a61ff]/25 dark:via-indigo-600/15" />
                <div className="absolute -bottom-[15%] right-[10%] h-[420px] w-[420px] rounded-full bg-purple-600/10 blur-[130px]" />
            </div>

            <div className="relative z-10 w-full max-w-md">
                <Suspense fallback={<Spinner />}>
                    <Consent />
                </Suspense>
            </div>
        </div>
    )
}

const ACCESS: Record<string, { title: string; items: string[] }> = {
    // Mail access is listed per permission below (the user picks them)
    mail: { title: "Airsend Mail", items: [] },
    // "Sign in with AirSend" (e.g. the desktop app): the API scopes are listed as permissions below
    api: { title: "AirSend account", items: ["Stay signed in on this device until you remove its access"] },
    calendar: {
        title: "Airsend Calendar",
        items: [
            "See your calendars, events and their attendees",
            "Create, change and delete events (attendees are emailed)",
            "Check when people who share their availability with you are busy",
        ],
    },
}

function Consent() {
    const searchParams = useSearchParams()
    const requestId = searchParams.get("request_id") ?? ""
    const [request, setRequest] = useState<McpConsentRequest | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [busy, setBusy] = useState<"allow" | "deny" | null>(null)
    // Mail permissions the user allows (starts from each permission's default: read-only)
    const [allowed, setAllowed] = useState<Set<string>>(new Set())

    useEffect(() => {
        // Coming back from login adds ?token=; it must not stay in the address bar or history.
        if (searchParams.has("token")) {
            const url = new URL(window.location.href)
            url.searchParams.delete("token")
            window.history.replaceState(null, "", url.toString())
        }
        if (!requestId) {
            setError("This link is incomplete. Start connecting again from the app.")
            return
        }
        McpApi.getConsentRequest(requestId)
            .then((res) => {
                setRequest(res.data.result)
                setAllowed(new Set((res.data.result.permissions ?? []).filter((p) => p.default).map((p) => p.id)))
            })
            .catch((err) => {
                if (isUnauthorized(err)) {
                    window.location.href = signInUrl(`/v2/oauth/authorize?request_id=${encodeURIComponent(requestId)}`)
                    return
                }
                setError(errorMessage(err, "This request has expired. Start connecting again from the app."))
            })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [requestId])

    const decide = async (approved: boolean) => {
        setBusy(approved ? "allow" : "deny")
        try {
            const choices = request?.permissions?.length ? [...allowed] : undefined
            const res = await McpApi.decideConsentRequest(requestId, approved, choices)
            window.location.assign(res.data.result.redirect)
        } catch (err) {
            setBusy(null)
            setError(errorMessage(err, "Could not complete the request. Start connecting again from the app."))
        }
    }

    if (error) {
        return (
            <Shell>
                <div className="flex flex-col items-center gap-3 py-2 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400">
                        <AlertCircle className="h-5 w-5" />
                    </div>
                    <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                        Cannot connect
                    </h1>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-neutral-400">{error}</p>
                </div>
            </Shell>
        )
    }
    if (!request) return <Spinner />

    const access = ACCESS[request.scope] ?? { title: request.resource, items: ["Use this Airsend service on your behalf"] }
    const permissions = request.permissions ?? []
    const ScopeIcon = request.scope === "mail" ? Mail : request.scope === "api" ? KeyRound : CalendarDays
    const togglePermission = (id: string, on: boolean) =>
        setAllowed((prev) => {
            const next = new Set(prev)
            if (on) next.add(id)
            else next.delete(id)
            return next
        })
    return (
        <Shell>
            {/* Visual app <-> Airsend bridge + heading */}
            <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 dark:border-white/10 dark:bg-white/[0.06] dark:text-neutral-200">
                        <Bot className="h-4 w-4" />
                    </div>
                    <ArrowLeftRight className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500" />
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#5a61ff]/30 bg-[#5a61ff]/15 text-[#5a61ff] dark:text-indigo-400">
                        <ScopeIcon className="h-4 w-4" />
                    </div>
                </div>

                <h1 className="text-xl font-semibold leading-snug tracking-tight text-slate-900 dark:text-white">
                    Allow <span className="break-all text-[#5a61ff] dark:text-indigo-400">{request.client_name}</span> to use your {access.title}?
                </h1>

                <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100/80 px-3 py-1 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-neutral-300">
                    <span className="shrink-0">Signed in as</span>
                    <span className="truncate font-medium text-slate-900 dark:text-white">{request.email}</span>
                </div>
            </div>

            {/* Permissions block */}
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/90 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-neutral-300">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md border border-[#5a61ff]/25 bg-[#5a61ff]/10 text-[#5a61ff] dark:text-indigo-400">
                        <ScopeIcon className="h-3.5 w-3.5" />
                    </span>
                    It will be able to
                </div>
                {permissions.length > 0 && (
                    <ul className="space-y-2.5 text-sm text-slate-700 dark:text-neutral-300">
                        {permissions.map((p) => (
                            <li key={p.id} className="flex items-start gap-2.5">
                                <Checkbox
                                    id={`perm-${p.id}`}
                                    className="mt-0.5"
                                    checked={allowed.has(p.id)}
                                    onCheckedChange={(v) => togglePermission(p.id, v === true)}
                                />
                                <label htmlFor={`perm-${p.id}`} className="cursor-pointer leading-snug">
                                    <span className="font-medium text-slate-900 dark:text-white">{p.label}</span>
                                    {p.description && <span className="block text-xs text-slate-500 dark:text-neutral-400">{p.description}</span>}
                                </label>
                            </li>
                        ))}
                    </ul>
                )}
                <ul className="space-y-2.5 text-sm text-slate-700 dark:text-neutral-300">
                    {access.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span className="leading-snug">{item}</span>
                        </li>
                    ))}
                </ul>
            </div>

            {/* App & redirect verification details */}
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 rounded-xl border border-slate-200/80 bg-white/60 px-4 py-3 text-sm dark:border-white/10 dark:bg-white/[0.02]">
                <dt className="text-xs font-medium text-slate-500 dark:text-neutral-400">App</dt>
                <dd className="flex min-w-0 items-center justify-end gap-2">
                    <span className="truncate font-medium text-slate-900 dark:text-white">{request.client_name}</span>
                    {request.first_party ? (
                        <Badge
                            variant="outline"
                            className="shrink-0 border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                            title="An app made by Airsend"
                        >
                            Airsend app
                        </Badge>
                    ) : (
                        <Badge
                            variant="outline"
                            className="shrink-0 border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                            title="The app chose this name itself"
                        >
                            self-reported
                        </Badge>
                    )}
                </dd>
                <dt className="text-xs font-medium text-slate-500 dark:text-neutral-400">Returns to</dt>
                <dd
                    className="flex min-w-0 items-center justify-end gap-1.5 font-mono text-xs text-slate-800 dark:text-neutral-200"
                    title={request.redirect_uri}
                >
                    <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-neutral-500" />
                    <span className="truncate">{request.redirect_host}</span>
                </dd>
            </dl>

            {/* Revocation & trust note */}
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200/70 bg-slate-100/60 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 dark:border-white/[0.07] dark:bg-white/[0.02] dark:text-neutral-400">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                    Only allow apps you started connecting yourself. You can remove access any time in{" "}
                    <span className="font-medium text-slate-800 dark:text-neutral-200">Settings → AI connectors</span>.
                </span>
            </div>

            {/* Decision actions */}
            <div className="grid grid-cols-2 gap-3 pt-1">
                <Button
                    variant="outline"
                    size="lg"
                    className="h-11 rounded-xl border-slate-200 bg-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:border-white/15 dark:text-neutral-200 dark:hover:bg-white/[0.06] dark:hover:text-white"
                    disabled={busy !== null}
                    onClick={() => decide(false)}
                >
                    {busy === "deny" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Deny
                </Button>
                <Button
                    size="lg"
                    className="h-11 rounded-xl bg-[#5a61ff] font-medium text-white shadow-lg shadow-[#5a61ff]/25 hover:bg-[#4b52eb] dark:bg-[#5a61ff] dark:text-white dark:hover:bg-[#6a70ff]"
                    disabled={busy !== null || (permissions.length > 0 && allowed.size === 0)}
                    onClick={() => decide(true)}
                >
                    {busy === "allow" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Allow
                </Button>
            </div>
        </Shell>
    )
}

function Shell({ children }: { children: React.ReactNode }) {
    return (
        <div className="relative flex flex-col gap-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-2xl shadow-slate-900/5 backdrop-blur-xl dark:border-white/10 dark:bg-[#14161d]/90 dark:shadow-black/60 sm:p-7">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5a61ff]/60 to-transparent" />
            <div className="mx-auto w-32">
                <LogoImage w={128} />
            </div>
            {children}
        </div>
    )
}

function Spinner() {
    return (
        <Shell>
            <div className="flex flex-col items-center justify-center gap-3 py-10">
                <Loader2 className="h-6 w-6 animate-spin text-[#5a61ff] dark:text-indigo-400" />
                <p className="text-xs text-slate-500 dark:text-neutral-400">Loading authorization request...</p>
            </div>
        </Shell>
    )
}
