"use client"

import * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { AlertTriangle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { API } from "@/lib/api/handler"
import type { LoginBrand } from "@/components/branded-login/branded-login"
import { LoginForm } from "../../../(version-2)/_components/auth/login-form"

/** The API's sign-in error codes (?error= and the exchange's `code`), for the person signing in. */
const ERRORS: Record<string, string> = {
    access_denied: "The sign-in was cancelled or refused by your organization's identity provider.",
    expired: "This sign-in took too long or was already used. Start again.",
    sso_off: "Single sign-on was turned off for your organization. Sign in with your password.",
    idp_error: "Your organization's identity provider couldn't be reached. Try again in a moment.",
    invalid_token: "The identity provider's answer couldn't be verified. Contact your administrator.",
    email_not_verified: "Your e-mail address isn't verified at your identity provider. Contact your administrator.",
    no_email: "Your identity provider didn't send an e-mail address. Contact your administrator.",
    domain_not_allowed: "Your address's domain doesn't sign in with single sign-on here.",
    no_mailbox: "There's no mailbox for the address your identity provider gave. Contact your administrator.",
    account_unavailable: "This mailbox can't sign in right now (blocked, suspended or removed). Contact your administrator.",
    sso_failed: "Single sign-on didn't work. Try again.",
}
const FALLBACK = "Single sign-on didn't work. Try again."

type State = { kind: "working" } | { kind: "error"; message: string } | { kind: "continue"; answer: Record<string, unknown> }

/**
 * Reads the one-time code (or the error), takes it out of the address bar at once, and exchanges it (credentialed, from
 * this page's origin, which the API checks). The answer goes to the sign-in form, which handles it like a password
 * sign-in's: authenticator step, required 2FA setup, or the session (on a custom host kept as this host's cookie).
 */
export function SsoCallback({ brand }: { brand: LoginBrand | null }) {
    const searchParams = useSearchParams()
    // What the address had on arrival (it is cleared right away; the code is single use)
    const [arrival] = React.useState(() => ({ code: searchParams.get("code"), error: searchParams.get("error") }))
    const [state, setState] = React.useState<State>({ kind: "working" })
    const started = React.useRef(false)

    React.useEffect(() => {
        if (started.current) return
        started.current = true
        window.history.replaceState(null, "", window.location.pathname)
        if (arrival.error || !arrival.code) return
        API.exchangeSsoCode(arrival.code)
            .then(({ data }) => {
                if (data?.success && data.result && typeof data.result === "object") {
                    setState({ kind: "continue", answer: data.result as Record<string, unknown> })
                    return
                }
                const code = typeof data?.code === "string" ? data.code : ""
                setState({ kind: "error", message: ERRORS[code] ?? (typeof data?.message === "string" && data.message ? data.message : FALLBACK) })
            })
            .catch(() => setState({ kind: "error", message: "Couldn't reach AirSend to finish signing in. Check your connection and start again." }))
    }, [arrival])

    const failed: string | null = arrival.error
        ? ERRORS[arrival.error] ?? FALLBACK
        : !arrival.code
          ? "This sign-in link is incomplete. Start again from the sign-in page."
          : state.kind === "error"
            ? state.message
            : null

    if (failed) {
        return (
            <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex items-center justify-center rounded-full bg-red-500/10 p-3 text-red-600">
                    <AlertTriangle className="h-6 w-6" />
                </div>
                <h1 className="text-xl font-bold text-foreground">Couldn&apos;t sign you in</h1>
                <p className="text-sm text-muted-foreground">{failed}</p>
                <Button asChild className="w-full rounded-none">
                    <Link href="/v2">Back to sign in</Link>
                </Button>
            </div>
        )
    }

    if (state.kind === "continue") return <LoginForm brand={brand} ssoAnswer={state.answer} />

    return (
        <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Signing you in…</p>
        </div>
    )
}
