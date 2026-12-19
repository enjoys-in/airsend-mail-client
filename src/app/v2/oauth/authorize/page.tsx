"use client"

import React, { Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CalendarDays, Loader2, ShieldCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { LogoImage } from "@/components/logo-image"
import { McpApi, type McpConsentRequest, errorMessage, isUnauthorized, signInUrl } from "@/lib/api/mcp"

/**
 * OAuth consent for MCP clients (Claude, ChatGPT, ...): airsend-api's /oauth/authorize sends the
 * browser here with ?request_id=. Signed out → login, then back here. Allow/Deny → airsend-api
 * answers with the client's redirect URL (with a code, or access_denied).
 */
export default function Page() {
    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background p-6 md:p-10">
            <div className="w-full max-w-md">
                <Suspense fallback={<Spinner />}>
                    <Consent />
                </Suspense>
            </div>
        </div>
    )
}

const ACCESS: Record<string, { title: string; items: string[] }> = {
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
            .then((res) => setRequest(res.data.result))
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
            const res = await McpApi.decideConsentRequest(requestId, approved)
            window.location.assign(res.data.result.redirect)
        } catch (err) {
            setBusy(null)
            setError(errorMessage(err, "Could not complete the request. Start connecting again from the app."))
        }
    }

    if (error) {
        return (
            <Shell>
                <h1 className="text-lg font-semibold">Cannot connect</h1>
                <p className="text-sm text-muted-foreground">{error}</p>
            </Shell>
        )
    }
    if (!request) return <Spinner />

    const access = ACCESS[request.scope] ?? { title: request.resource, items: ["Use this Airsend service on your behalf"] }
    return (
        <Shell>
            <div className="flex flex-col gap-1 text-center">
                <h1 className="text-lg font-semibold">
                    Allow <span className="break-all">{request.client_name}</span> to use your {access.title}?
                </h1>
                <p className="text-sm text-muted-foreground">
                    Signed in as <span className="font-medium text-foreground">{request.email}</span>
                </p>
            </div>

            <div className="rounded-lg border p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                    <CalendarDays className="h-4 w-4" /> It will be able to
                </div>
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {access.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">App</dt>
                <dd className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-medium">{request.client_name}</span>
                    <Badge variant="outline" title="The app chose this name itself">self-reported</Badge>
                </dd>
                <dt className="text-muted-foreground">Returns to</dt>
                <dd className="truncate font-mono text-xs leading-5" title={request.redirect_uri}>{request.redirect_host}</dd>
            </dl>

            <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                Only allow apps you started connecting yourself. You can remove access any time in
                Settings → AI connectors.
            </p>

            <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="lg" disabled={busy !== null} onClick={() => decide(false)}>
                    {busy === "deny" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Deny
                </Button>
                <Button size="lg" disabled={busy !== null} onClick={() => decide(true)}>
                    {busy === "allow" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Allow
                </Button>
            </div>
        </Shell>
    )
}

function Shell({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-5 rounded-xl border bg-card p-6 shadow-sm">
            <div className="mx-auto w-32"><LogoImage w={128} /></div>
            {children}
        </div>
    )
}

function Spinner() {
    return (
        <div className="flex justify-center p-10">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
    )
}
