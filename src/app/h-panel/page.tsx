'use client'

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import React, { Suspense, useState } from "react"
import { API } from "@/lib/api/handler"
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Loader2, Mail } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"
import { Spinner } from "@/components/common/spinner"
import { useAppDispatch } from "@/store/hooks"
import { setLogin } from "@/store/slices/account/admin"
import Cookies from "js-cookie"

import Link from "next/link"
import { FavIcon } from "@/components/logo-image"

/** How long before another code can be asked for (the API also limits it). */
const RESEND_AFTER_SEC = 60

type Step = "start" | "code" | "link" | "profile"

/** The API's message for a failed call, from a refused response or a success:false body. */
function messageOf(error: unknown, fallback = "Something went wrong. Please try again later."): string {
    const data = (error as { response?: { data?: { message?: unknown } } })?.response?.data
    if (typeof data?.message === "string" && data.message) return data.message
    if (error instanceof Error && error.message && !/status code/i.test(error.message)) return error.message
    return fallback
}

export default function LoginPage() {
    return (
        <Suspense fallback={<Spinner />}>
            <LoginContent />
        </Suspense>
    )
}

function LoginContent() {
    const searchParams = useSearchParams()
    const dispatch = useAppDispatch()

    const router = useRouter()
    const [isLoading, setIsLoading] = useState(false)
    const [loadingText, setLoadingText] = useState("Authenticating")
    const { toast } = useToast()

    const [step, setStep] = useState<Step>("start")
    const [email, setEmail] = useState("")
    const [code, setCode] = useState("")
    const [sending, setSending] = useState(false)
    const [verifying, setVerifying] = useState(false)
    const [resendIn, setResendIn] = useState(0)
    const [linkToken, setLinkToken] = useState<string | null>(null)
    // A new address's profile step: the sign-up token from verify, the name and the Terms
    const [signupToken, setSignupToken] = useState<string | null>(null)
    const [fullName, setFullName] = useState("")
    const [acceptTerms, setAcceptTerms] = useState(false)

    const fail = (error: unknown) => {
        toast({ variant: "destructive", title: "Sign-in failed", description: messageOf(error) })
    }

    /** Keeps the admin session the API answered with, then opens the dashboard. */
    const finishLogin = (result: { admin_access_token: string; user: any }) => {
        if (result?.admin_access_token) {
            Cookies.set("admin_access_token", result.admin_access_token, { expires: 90, path: "/" });
            if (typeof window !== "undefined") {
                localStorage.setItem("admin_access_token", result.admin_access_token);
            }
        }
        dispatch(setLogin({ user: result.user, token: result.admin_access_token }))
        router.push("/h-panel/dashboard")
    }

    const handleGoogleLogin = async () => {
        try {
            const { data } = await API.handleGoogleLogin()
            if (!data.success) {
                throw new Error(data.message)
            }
            window.location.href = data.result
        } catch (error) {
            fail(error)
        }
    }

    const requestCode = async (event?: React.FormEvent) => {
        event?.preventDefault()
        const address = email.trim().toLowerCase()
        if (!address) return
        setSending(true)
        try {
            const { data } = await API.requestAdminEmailCode(address)
            if (!data.success) throw new Error(data.message)
            setEmail(address)
            setCode("")
            setStep("code")
            setResendIn(RESEND_AFTER_SEC)
            toast({ title: "Check your email", description: `We sent a sign-in code to ${address}.` })
        } catch (error) {
            fail(error)
        } finally {
            setSending(false)
        }
    }

    const verify = async (body: { email: string; code: string } | { token: string }) => {
        setVerifying(true)
        try {
            const { data } = await API.verifyAdminEmailLogin(body)
            if (!data.success) throw new Error(data.message)
            // A new address: no account yet, it sets up its profile first
            if (data.result?.needs_profile) {
                setSignupToken(data.result.signup_token)
                setEmail(data.result.email ?? email)
                setFullName("")
                setAcceptTerms(false)
                setStep("profile")
                setVerifying(false)
                if (searchParams.has("login_token")) router.replace("/h-panel")
                return
            }
            finishLogin(data.result)
        } catch (error) {
            fail(error)
            setCode("")
            setVerifying(false)
        }
    }

    const completeSignup = async (event: React.FormEvent) => {
        event.preventDefault()
        if (!signupToken) return
        setVerifying(true)
        try {
            const { data } = await API.completeAdminEmailSignup({ signup_token: signupToken, name: fullName.trim(), accept_terms: acceptTerms })
            if (!data.success) throw new Error(data.message)
            finishLogin(data.result)
        } catch (error) {
            fail(error)
            setVerifying(false)
        }
    }

    const submitCode = (value: string) => {
        if (/^\d{6}$/.test(value) && !verifying) void verify({ email, code: value })
    }

    // The resend countdown
    React.useEffect(() => {
        if (resendIn <= 0) return
        const timer = setTimeout(() => setResendIn((s) => s - 1), 1000)
        return () => clearTimeout(timer)
    }, [resendIn])

    React.useEffect(() => {
        const texts = [
            "Authenticating",
            "Verifying credentials",
            "Connecting to Google",
            "Almost there"
        ];

        if (isLoading) {
            let index = 0;
            setLoadingText(texts[index]); // show first immediately

            const interval = setInterval(() => {
                index += 1;
                if (index < texts.length) {
                    setLoadingText(texts[index]);
                } else {
                    clearInterval(interval); // stop when done
                }
            }, 1500);

            return () => clearInterval(interval);
        }
    }, [isLoading]);

    React.useEffect(() => {
        // Back from Google: finish its sign-in, with the state it was started with
        const googleCode = searchParams.get("code")?.trim()
        if (googleCode) {
            setIsLoading(true)
            API.handleGoogleCallback(googleCode, searchParams.get("state") ?? "").then(({ data }) => {
                if (!data.success) {
                    throw new Error(data.message)
                }
                finishLogin(data.result)
            }).catch((error) => {
                fail(error)
                setIsLoading(false)
                router.replace("/h-panel")
            })
            return
        }
        // The emailed link: asks before signing in, so a mail scanner opening the link does not use it up
        const token = searchParams.get("login_token")?.trim()
        if (token) {
            setLinkToken(token)
            setEmail(searchParams.get("email") ?? "")
            setStep("link")
        }
    }, [])

    const backToStart = () => {
        setStep("start")
        setCode("")
        setLinkToken(null)
        setSignupToken(null)
        if (searchParams.has("login_token")) router.replace("/h-panel")
    }

    const nameValid = fullName.trim().length >= 2 && fullName.trim().length <= 80

    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
            <div className="w-full max-w-sm rounded-xl border border-border/70 bg-card p-8 text-card-foreground">
                <div className="flex flex-col items-center text-center">
                    <FavIcon w={48} />
                    {isLoading ? (
                        <div className="mt-6 flex flex-col items-center gap-3" role="status" aria-live="polite">
                            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                            <h1 className="text-lg font-medium">{loadingText}</h1>
                            <p className="text-sm text-muted-foreground">Please wait while we verify your credentials</p>
                        </div>
                    ) : step === "profile" ? (
                        <>
                            <h1 className="mt-6 text-xl font-medium tracking-tight">Set up your account</h1>
                            <p className="mt-1 text-sm text-muted-foreground">You are new to AirSend. Tell us your name to create your admin account.</p>
                            <form className="mt-6 w-full space-y-4 text-left" onSubmit={completeSignup}>
                                <div className="space-y-2">
                                    <Label htmlFor="signup-email">Email</Label>
                                    <Input id="signup-email" type="email" value={email} readOnly disabled />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="signup-name">Full name</Label>
                                    <Input
                                        id="signup-name"
                                        autoComplete="name"
                                        autoFocus
                                        required
                                        minLength={2}
                                        maxLength={80}
                                        placeholder="Jane Doe"
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                    />
                                </div>
                                <div className="flex items-start gap-2">
                                    <Checkbox id="signup-terms" checked={acceptTerms} onCheckedChange={(v) => setAcceptTerms(v === true)} className="mt-0.5" />
                                    <Label htmlFor="signup-terms" className="text-xs font-normal leading-5 text-muted-foreground">
                                        I agree to the{" "}
                                        <Link href="/terms" target="_blank" className="underline underline-offset-2 hover:text-foreground">Terms of Service</Link>
                                        {" "}and{" "}
                                        <Link href="/privacy-policy" target="_blank" className="underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>
                                    </Label>
                                </div>
                                <Button type="submit" className="h-10 w-full" disabled={verifying || !nameValid || !acceptTerms}>
                                    {verifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Create account
                                </Button>
                            </form>
                            <Button variant="ghost" className="mt-2 h-9 w-full text-muted-foreground" onClick={backToStart} disabled={verifying}>
                                Use another email
                            </Button>
                        </>
                    ) : step === "link" ? (
                        <>
                            <h1 className="mt-6 text-xl font-medium tracking-tight">Sign in to AirSend</h1>
                            <p className="mt-1 text-sm text-muted-foreground">
                                {email ? <>Continue as <span className="font-medium text-foreground">{email}</span></> : "Continue with the link from your email"}
                            </p>
                            <Button
                                className="mt-6 h-10 w-full"
                                disabled={verifying || !linkToken}
                                onClick={() => linkToken && verify({ token: linkToken })}
                            >
                                {verifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Sign in
                            </Button>
                            <Button variant="ghost" className="mt-2 h-9 w-full text-muted-foreground" onClick={backToStart}>
                                Use another way to sign in
                            </Button>
                        </>
                    ) : step === "code" ? (
                        <>
                            <h1 className="mt-6 text-xl font-medium tracking-tight">Check your email</h1>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Enter the 6-digit code we sent to <span className="font-medium text-foreground">{email}</span>. It expires in 10 minutes.
                            </p>
                            <div className="mt-6 flex justify-center">
                                <InputOTP
                                    maxLength={6}
                                    value={code}
                                    onChange={(value) => setCode(value.replace(/\D/g, ""))}
                                    onComplete={submitCode}
                                    disabled={verifying}
                                    autoFocus
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    aria-label="Sign-in code"
                                >
                                    <InputOTPGroup>
                                        {Array.from({ length: 6 }, (_, i) => <InputOTPSlot key={i} index={i} />)}
                                    </InputOTPGroup>
                                </InputOTP>
                            </div>
                            <Button className="mt-6 h-10 w-full" disabled={verifying || code.length !== 6} onClick={() => submitCode(code)}>
                                {verifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Sign in
                            </Button>
                            <div className="mt-4 flex w-full items-center justify-between text-sm">
                                <button type="button" className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground" onClick={backToStart}>
                                    <ArrowLeft className="h-3.5 w-3.5" /> Change email
                                </button>
                                <button
                                    type="button"
                                    className="text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
                                    disabled={resendIn > 0 || sending}
                                    onClick={() => requestCode()}
                                >
                                    {resendIn > 0 ? `Resend code in ${resendIn}s` : sending ? "Sending…" : "Resend code"}
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            <h1 className="mt-6 text-xl font-medium tracking-tight">Welcome back</h1>
                            <p className="mt-1 text-sm text-muted-foreground">Sign in to the AirSend admin panel</p>

                            <Button
                                variant="outline"
                                className="mt-6 h-10 w-full gap-2"
                                disabled={isLoading}
                                onClick={handleGoogleLogin}
                            >
                                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                                    <path
                                        fill="currentColor"
                                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                    />
                                    <path
                                        fill="currentColor"
                                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                    />
                                    <path
                                        fill="currentColor"
                                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                    />
                                    <path
                                        fill="currentColor"
                                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                    />
                                </svg>
                                Continue with Google
                            </Button>

                            <div className="my-5 flex w-full items-center gap-3 text-xs text-muted-foreground">
                                <span className="h-px flex-1 bg-border" />
                                or
                                <span className="h-px flex-1 bg-border" />
                            </div>

                            <form className="w-full space-y-3 text-left" onSubmit={requestCode}>
                                <Label htmlFor="admin-email">Email</Label>
                                <Input
                                    id="admin-email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="you@company.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                                <Button type="submit" className="h-10 w-full gap-2" disabled={sending || !email.trim()}>
                                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                                    Email me a sign-in code
                                </Button>
                            </form>

                            <p className="mt-6 text-xs text-muted-foreground">
                                By signing in, you agree to our{" "}
                                <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">Terms of Service</Link>
                                {" "}and{" "}
                                <Link href="/privacy-policy" className="underline underline-offset-2 hover:text-foreground">Privacy Policy</Link>.
                            </p>
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}
