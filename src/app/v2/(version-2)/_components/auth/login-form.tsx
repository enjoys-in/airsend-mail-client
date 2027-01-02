"use client"

import type React from "react"
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"
import { AirsendLogo } from "@/components/shared/airsend-logo"
import { useRouter, useSearchParams } from "next/navigation"

import { setCurrAccount } from "@/store/slices/account"
import { useAppDispatch } from "@/store/hooks"
import Link from "next/link"
import { Eye, EyeOff, Fingerprint, ShieldCheck, ArrowLeft, KeyRound, Loader2 } from "lucide-react"
import { resolveSafeRedirect, withToken } from "@/lib/safe-redirect"
import { setLastAccount } from "@/lib/api/last-account"
import { markMailboxSyncDue } from "@/db/mailbox-sync"
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser"
import { LoginBrandHeader, type LoginBrand, type LoginMode } from "@/components/branded-login/branded-login"
import { isCustomWebmailHost, storeHostSession } from "@/lib/branding/host-session"
import { NO_SSO, PRESET_NAMES, ssoStartHref, type SsoDiscovery } from "@/lib/types/sso"


/** The page's host never changes while it is open. */
const subscribeNever = () => () => {}

const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/**
 * The sign-in's ?redirect= / ?return_to= kept across the single sign-on round trip (the identity provider brings the
 * browser back to /v2/sso/callback without it). Checked again with resolveSafeRedirect when used.
 */
const SSO_REDIRECT_KEY = "airsend_sso_redirect"

function keepRedirectForSso(value: string | null) {
    try {
        if (value) sessionStorage.setItem(SSO_REDIRECT_KEY, value)
        else sessionStorage.removeItem(SSO_REDIRECT_KEY)
    } catch {
        /* private mode: the sign-in still works, it just opens the mailbox */
    }
}

function takeRedirectAfterSso(): string | null {
    try {
        const value = sessionStorage.getItem(SSO_REDIRECT_KEY)
        sessionStorage.removeItem(SSO_REDIRECT_KEY)
        return value
    } catch {
        return null
    }
}

/** "Continue with Acme" (the organization's name), else the provider's ("Continue with Okta"), else "Continue with SSO". */
function ssoButtonLabel(sso: SsoDiscovery): string {
    if (sso.org?.name) return `Continue with ${sso.org.name}`
    if (sso.provider !== "saml" && sso.preset && sso.preset !== "generic") return `Continue with ${PRESET_NAMES[sso.preset]}`
    return "Continue with SSO"
}

type LoginFormProps = React.ComponentPropsWithoutRef<"div"> & {
    /** An organization's look (custom webmail address): its logo, title and welcome text instead of AirSend's. */
    brand?: LoginBrand | null
    /** Light / dark forced (the h-panel preview). */
    mode?: LoginMode
    /** The h-panel branding preview: looks the same, signs nobody in. */
    preview?: boolean
    /**
     * /v2/sso/callback: the single sign-on exchange's answer, the same as a password sign-in's. It continues exactly
     * like one (authenticator step, required 2FA setup, or signed in).
     */
    ssoAnswer?: Record<string, unknown> | null
}

export function LoginForm({ className, brand, mode, preview, ssoAnswer, ...props }: LoginFormProps) {
    const router = useRouter()
    const searchParams = useSearchParams()
    const { toast } = useToast()
    const dispatch = useAppDispatch()
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    const [isLoading, setIsLoading] = useState(false)

    // TOTP challenge state (also the step after a single sign-on when the mailbox has TOTP)
    const [mfaToken, setMfaToken] = useState<string | null>(() =>
        ssoAnswer?.requires_totp && typeof ssoAnswer.mfa_token === "string" ? ssoAnswer.mfa_token : null
    )
    const [totpCode, setTotpCode] = useState("")

    // Forced first-login password change state
    const [changeToken, setChangeToken] = useState<string | null>(null)
    const [newPassword, setNewPassword] = useState("")
    const [confirmNewPassword, setConfirmNewPassword] = useState("")

    // Mandatory TOTP enrollment state (org admin enforced — QR fetched server-side)
    const [mfaSetup, setMfaSetup] = useState<{ mfa_token: string; digits?: number } | null>(() =>
        ssoAnswer?.requires_mfa_setup && typeof ssoAnswer.mfa_token === "string"
            ? { mfa_token: ssoAnswer.mfa_token, digits: typeof ssoAnswer.digits === "number" ? ssoAnswer.digits : 6 }
            : null
    )

    // An organization's custom webmail address: passkeys are bound to the host they were made on (airsend.in), so they
    // can't sign in here. Branded (or the h-panel preview of it) is known on the first render; a custom host whose look
    // couldn't be read shows AirSend's login, and the host itself decides after mounting.
    const onCustomHost = useSyncExternalStore(subscribeNever, isCustomWebmailHost, () => false)
    const customHost = !!brand || !!preview || onCustomHost

    // Single sign-on (airsend-api docs/sso.md): asked for the typed address's domain (debounced) and, on a custom
    // webmail host, for the host itself. The address's answer wins once there is one for what is typed now.
    const [hostSso, setHostSso] = useState<SsoDiscovery>(NO_SSO)
    const [emailSso, setEmailSso] = useState<{ email: string; sso: SsoDiscovery } | null>(null)
    // Required SSO hides the password; break-glass mailboxes open it with "Administrator sign-in"
    const [passwordAnyway, setPasswordAnyway] = useState(false)
    const [ssoNotice, setSsoNotice] = useState<string | null>(null)
    const typedEmail = email.trim().toLowerCase()
    const sso = emailSso && emailSso.email === typedEmail ? emailSso.sso : hostSso
    const ssoOnly = sso.sso && sso.required && !passwordAnyway && !!sso.start_url

    useEffect(() => {
        if (preview || !onCustomHost) return
        let alive = true
        void API.discoverSso({ host: window.location.hostname }).then((found) => alive && setHostSso(found))
        return () => {
            alive = false
        }
    }, [preview, onCustomHost])

    useEffect(() => {
        if (preview || !looksLikeEmail(typedEmail)) return
        let alive = true
        const timer = window.setTimeout(() => {
            void API.discoverSso({ email: typedEmail }).then((found) => {
                if (alive) setEmailSso((prev) => (prev?.email === typedEmail && prev.sso.required && !found.sso ? prev : { email: typedEmail, sso: found }))
            })
        }, 450)
        return () => {
            alive = false
            window.clearTimeout(timer)
        }
    }, [preview, typedEmail])

    /** To the identity provider (top-level navigation); it comes back to /v2/sso/callback on this host. */
    const continueWithSso = () => {
        if (preview || !sso.start_url) return
        let url = sso.start_url
        if (looksLikeEmail(typedEmail) && !/[?&]email=/.test(url)) url += `${url.includes("?") ? "&" : "?"}email=${encodeURIComponent(typedEmail)}`
        keepRedirectForSso(searchParams.get("redirect") || searchParams.get("return_to"))
        setIsLoading(true)
        window.location.href = ssoStartHref(url, window.location.host)
    }

    /** A password (or passkey) sign-in refused because the organization requires SSO: show only its button. */
    const switchToSso = (data: { message?: string; result?: { start_url?: unknown } | null }) => {
        const startUrl = typeof data.result?.start_url === "string" ? data.result.start_url : sso.start_url
        setEmailSso({ email: typedEmail, sso: { ...sso, sso: true, required: true, start_url: startUrl } })
        setPasswordAnyway(false)
        setPassword("")
        setSsoNotice(data.message || "Your organization signs in with single sign-on.")
        setIsLoading(false)
    }

    const finishLogin = (result: any) => {
        // On a custom webmail address the API's airsend.in cookie never reaches this host: keep the token as its own
        // (before navigating, so proxy.ts sees the session). Nothing happens on AirSend's hosts.
        storeHostSession(result?.token)
        // Signed in (or an account added): its mailbox lists are fetched once, then read from this device
        markMailboxSyncDue(result?.email)
        dispatch(setCurrAccount(result))
        // Cached data shown before /profile answers is this account's, not the previous sign-in's
        setLastAccount(result?.email)
        toast({
            title: "Success",
            description: "You have been logged in successfully",
            duration: 2000,
        })

        const redirectParam = searchParams.get("redirect") || searchParams.get("return_to") || (ssoAnswer ? takeRedirectAfterSso() : null)
        const target = resolveSafeRedirect(redirectParam, window.location.origin)
        if (target) {
            window.location.href = withToken(target, result?.token).toString()
            return
        }
        router.push("/v2/u/mail/inbox")
    }

    const handleAuthResult = (result: any) => {
        if (result?.requires_password_change && result?.change_token) {
            setChangeToken(result.change_token)
            setMfaToken(null)
            setMfaSetup(null)
            setIsLoading(false)
            return true
        }
        if (result?.requires_totp && result?.mfa_token) {
            setMfaToken(result.mfa_token)
            setChangeToken(null)
            setMfaSetup(null)
            setIsLoading(false)
            return true
        }
        if (result?.requires_mfa_setup && result?.mfa_token) {
            setMfaSetup({
                mfa_token: result.mfa_token,
                digits: result.digits ?? 6,
            })
            setChangeToken(null)
            setMfaToken(null)
            setIsLoading(false)
            return true
        }
        return false
    }

    // /v2/sso/callback with a session straight away (no authenticator step): finish like a password sign-in
    const finishSsoSignIn = useEffectEvent((answer: Record<string, unknown>) => {
        if (!handleAuthResult(answer)) finishLogin(answer)
    })
    const ssoHandled = useRef(false)
    useEffect(() => {
        if (!ssoAnswer || ssoHandled.current || ssoAnswer.requires_totp || ssoAnswer.requires_mfa_setup) return
        ssoHandled.current = true
        finishSsoSignIn(ssoAnswer)
    }, [ssoAnswer])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (isLoading || preview) return
        if (ssoOnly) {
            continueWithSso()
            return
        }
        if (!email || !password) {
            toast({
                title: "Error",
                description: "Please fill in all fields",
                variant: "destructive",
            })
            return
        }

        setIsLoading(true)
        try {
            const { data } = await API.handleLogin({
                email,
                password,
            })
            if (!data.success && data.code === "SSO_REQUIRED") {
                switchToSso(data)
                return
            }
            if (!data.success) {
                setIsLoading(false)
                toast({
                    title: "Authentication Failed",
                    description: data.message,
                    variant: "destructive",
                })
                return
            }

            if (handleAuthResult(data.result)) return
            finishLogin(data.result)
        } catch {
            setIsLoading(false)
            toast({
                title: "Error",
                description: "Something went wrong. Please try again.",
                variant: "destructive",
            })
        }
    }

    const handleForcePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!changeToken || isLoading) return
        if (newPassword.length < 8) {
            toast({ title: "Password too short", description: "Minimum 8 characters required.", variant: "destructive" })
            return
        }
        if (newPassword !== confirmNewPassword) {
            toast({ title: "Passwords do not match", variant: "destructive" })
            return
        }
        setIsLoading(true)
        try {
            const { data } = await API.forceChangePassword({
                change_token: changeToken,
                new_password: newPassword,
            })
            if (!data?.success) throw new Error(data?.message || "Failed to update password")
            setNewPassword("")
            setConfirmNewPassword("")
            if (handleAuthResult(data.result)) return
            finishLogin(data.result)
        } catch (err: any) {
            setIsLoading(false)
            toast({
                title: "Error",
                description: err?.response?.data?.message || err?.message || "Could not update password",
                variant: "destructive",
            })
        }
    }

    const handleTotpSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!mfaToken || !totpCode.trim() || isLoading) return
        setIsLoading(true)
        try {
            const { data } = await API.verifyTotpLogin({
                mfa_token: mfaToken,
                code: totpCode.trim(),
            })
            if (!data?.success) {
                setIsLoading(false)
                toast({
                    title: "Verification Failed",
                    description: data?.message || "Invalid code",
                    variant: "destructive",
                })
                return
            }
            finishLogin(data.result)
        } catch (err: any) {
            setIsLoading(false)
            toast({
                title: "Verification Failed",
                description: err?.response?.data?.message || "Invalid authenticator code",
                variant: "destructive",
            })
        }
    }

    const handleMfaSetupSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!mfaSetup || !totpCode.trim() || isLoading) return
        setIsLoading(true)
        try {
            const { data } = await API.completeTotpSetupLogin({
                mfa_token: mfaSetup.mfa_token,
                code: totpCode.trim(),
            })
            if (!data?.success) throw new Error(data?.message || "Invalid verification code")
            finishLogin(data.result)
        } catch (err: any) {
            setIsLoading(false)
            toast({
                title: "Setup Failed",
                description: err?.response?.data?.message || err?.message || "Invalid code",
                variant: "destructive",
            })
        }
    }

    const handlePasskeyLogin = async () => {
        if (isLoading || preview || customHost) return
        if (!browserSupportsWebAuthn()) {
            toast({
                title: "Passkeys Unsupported",
                description: "Your browser does not support Passkeys / WebAuthn.",
                variant: "destructive",
            })
            return
        }
        setIsLoading(true)
        try {
            const optRes = await API.passkeyLoginOptions(email.trim() || undefined)
            if (!optRes.data?.success) throw new Error(optRes.data?.message || "Could not start passkey sign-in")

            const { challenge_id, options } = optRes.data.result
            const credential = await startAuthentication({ optionsJSON: options })

            const verifyRes = await API.passkeyLoginVerify({
                challenge_id,
                credential,
            })
            if (!verifyRes.data?.success && verifyRes.data?.code === "SSO_REQUIRED") {
                switchToSso(verifyRes.data)
                return
            }
            if (!verifyRes.data?.success) throw new Error(verifyRes.data?.message || "Passkey login failed")

            if (handleAuthResult(verifyRes.data.result)) return
            finishLogin(verifyRes.data.result)
        } catch (err: any) {
            setIsLoading(false)
            toast({
                title: "Passkey Sign-In Failed",
                description: err?.response?.data?.message || err?.message || "Could not sign in with passkey",
                variant: "destructive",
            })
        }
    }

    if (changeToken) {
        return (
            <div className={cn("flex flex-col gap-6", className)} {...props}>
                <form onSubmit={handleForcePasswordSubmit}>
                    <div className="flex flex-col gap-6">
                        <div className="flex flex-col items-center gap-2 text-center">
                            <div className="flex items-center justify-center rounded-full bg-primary/10 p-3 text-primary">
                                <KeyRound className="h-6 w-6" />
                            </div>
                            <h1 className="text-xl font-bold dark:text-gray-50">Change Password Required</h1>
                            <p className="text-xs text-muted-foreground">
                                Your organization administrator requires you to set a new password before continuing.
                            </p>
                        </div>
                        <div className="flex flex-col gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="new-pw">New Password</Label>
                                <Input
                                    id="new-pw"
                                    type="password"
                                    minLength={8}
                                    value={newPassword}
                                    className="rounded-none"
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="confirm-pw">Confirm New Password</Label>
                                <Input
                                    id="confirm-pw"
                                    type="password"
                                    minLength={8}
                                    value={confirmNewPassword}
                                    className="rounded-none"
                                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                                    required
                                />
                            </div>
                            <Button type="submit" className="w-full rounded-none" disabled={isLoading}>
                                {isLoading ? "Updating..." : "Update Password & Continue"}
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                className="w-full rounded-none gap-2"
                                onClick={() => setChangeToken(null)}
                            >
                                <ArrowLeft className="h-4 w-4" /> Back
                            </Button>
                        </div>
                    </div>
                </form>
            </div>
        )
    }

    if (mfaSetup) {
        return (
            <div className={cn("flex flex-col gap-6", className)} {...props}>
                <form onSubmit={handleMfaSetupSubmit}>
                    <div className="flex flex-col gap-5">
                        <div className="flex flex-col items-center gap-2 text-center">
                            <div className="flex items-center justify-center rounded-full bg-primary/10 p-3 text-primary">
                                <ShieldCheck className="h-6 w-6" />
                            </div>
                            <h1 className="text-xl font-bold dark:text-gray-50">Set Up Two-Factor Authentication</h1>
                            <p className="text-xs text-muted-foreground">
                                Your organization requires 2FA. Scan this QR code in your authenticator app and enter the 6-digit code.
                            </p>
                        </div>
                        <div className="flex justify-center">
                            <div className="inline-flex rounded-xl border bg-white p-3 shadow-xs">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={`/api/v2/security/totp-qr?mfa_token=${encodeURIComponent(mfaSetup.mfa_token)}`}
                                    alt="Authenticator QR Code"
                                    width={176}
                                    height={176}
                                    className="h-44 w-44"
                                />
                            </div>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="setup-totp">6-Digit Code</Label>
                            <Input
                                id="setup-totp"
                                type="text"
                                inputMode="numeric"
                                autoFocus
                                maxLength={6}
                                placeholder="123456"
                                value={totpCode}
                                className="rounded-none text-center tracking-widest font-mono"
                                onChange={(e) => setTotpCode(e.target.value)}
                                required
                            />
                        </div>
                        <Button type="submit" className="w-full rounded-none" disabled={isLoading}>
                            {isLoading ? "Activating..." : "Activate 2FA & Sign In"}
                        </Button>
                    </div>
                </form>
            </div>
        )
    }

    if (mfaToken) {
        return (
            <div className={cn("flex flex-col gap-6", className)} {...props}>
                <form onSubmit={handleTotpSubmit}>
                    <div className="flex flex-col gap-6">
                        <div className="flex flex-col items-center gap-2 text-center">
                            <div className="flex items-center justify-center rounded-full bg-primary/10 p-3 text-primary">
                                <ShieldCheck className="h-6 w-6" />
                            </div>
                            <h1 className="text-xl font-bold dark:text-gray-50">Two-Factor Authentication</h1>
                            <p className="text-xs text-muted-foreground">
                                Enter the 6-digit code from your authenticator app or a backup code.
                            </p>
                        </div>
                        <div className="flex flex-col gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="totp-code">Verification Code</Label>
                                <Input
                                    id="totp-code"
                                    type="text"
                                    inputMode="numeric"
                                    autoFocus
                                    maxLength={9}
                                    placeholder="123456"
                                    value={totpCode}
                                    className="rounded-none text-center tracking-widest font-mono"
                                    onChange={(e) => setTotpCode(e.target.value)}
                                    required
                                />
                            </div>
                            <Button type="submit" className="w-full rounded-none" disabled={isLoading}>
                                {isLoading ? "Verifying..." : "Verify & Sign In"}
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                className="w-full rounded-none gap-2"
                                onClick={() => {
                                    // After single sign-on there is no password step to go back to: start again
                                    if (ssoAnswer) {
                                        window.location.assign("/v2")
                                        return
                                    }
                                    setMfaToken(null)
                                    setTotpCode("")
                                }}
                            >
                                <ArrowLeft className="h-4 w-4" /> {ssoAnswer ? "Back to sign in" : "Back to password"}
                            </Button>
                        </div>
                    </div>
                </form>
            </div>
        )
    }

    // After single sign-on with a session straight away: nothing to fill in, the effect above signs in
    if (ssoAnswer) {
        return (
            <div className={cn("flex flex-col items-center gap-3 py-6 text-center", className)} role="status" {...props}>
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Signing you in…</p>
            </div>
        )
    }

    return (
        <div className={cn("flex flex-col gap-6", className)} {...props}>
            <form onSubmit={handleSubmit}>
                <div className="flex flex-col gap-6">
                    {brand ? (
                        <LoginBrandHeader brand={brand} mode={mode} />
                    ) : (
                        <div className="flex flex-col items-center gap-2">
                            <div className="group/logo flex items-center justify-center rounded-md">
                                <AirsendLogo size="lg" />
                            </div>
                            <h1 className="text-xl font-bold dark:text-gray-50">Welcome</h1>
                        </div>
                    )}
                    <div className="flex flex-col gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                placeholder="m@example.com"
                                value={email}
                                className="rounded-none"
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>
                        {!ssoOnly && (
                            <div className="grid gap-2">
                                <Label htmlFor="password">Password</Label>
                                <div className="relative">
                                    <Input
                                        id="password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="••••••••"
                                        value={password}
                                        className="rounded-none pr-10"
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                        aria-pressed={showPassword}
                                        className="absolute right-0 top-0 flex h-full items-center px-3 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                            </div>
                        )}
                        {ssoNotice && (
                            <p role="status" className="flex items-start gap-1.5 text-xs text-muted-foreground">
                                <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                {ssoNotice}
                            </p>
                        )}
                        {ssoOnly ? (
                            <>
                                <Button type="submit" className="w-full rounded-none gap-2" disabled={isLoading}>
                                    <KeyRound className="h-4 w-4" />
                                    {isLoading ? "Opening sign-in..." : ssoButtonLabel(sso)}
                                </Button>
                                <p className="text-center text-xs text-muted-foreground">
                                    Your organization signs in with single sign-on.{" "}
                                    <button
                                        type="button"
                                        className="underline underline-offset-4 hover:text-foreground"
                                        onClick={() => {
                                            setPasswordAnyway(true)
                                            setSsoNotice(null)
                                        }}
                                    >
                                        Administrator sign-in
                                    </button>
                                </p>
                            </>
                        ) : (
                            <>
                                <Button type="submit" className="w-full rounded-none" disabled={isLoading}>
                                    {isLoading ? "Logging in..." : "Login"}
                                </Button>
                                {sso.sso && sso.start_url && (
                                    <Button type="button" variant="outline" className="w-full rounded-none gap-2" disabled={isLoading} onClick={continueWithSso}>
                                        <KeyRound className="h-4 w-4" />
                                        {ssoButtonLabel(sso)}
                                    </Button>
                                )}
                                {customHost ? (
                                    <p className="flex items-start justify-center gap-1.5 text-center text-xs text-muted-foreground">
                                        <Fingerprint className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                        Use your password and authenticator code on this address.
                                    </p>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="w-full rounded-none gap-2"
                                        disabled={isLoading}
                                        onClick={handlePasskeyLogin}
                                    >
                                        <Fingerprint className="h-4 w-4" />
                                        Sign in with Passkey
                                    </Button>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </form>
            <div className="text-balance text-center text-xs text-muted-foreground [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-primary">
                By clicking continue, you agree to our <Link href="/terms">Terms of Service</Link> and <Link href="/privacy-policy">Privacy Policy</Link>.
            </div>
        </div>
    )
}
