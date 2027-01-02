"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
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
import { Section } from "../../_components/kit"
import { cn } from "@/lib/utils"
import type { SsoSettings } from "@/lib/types/sso"

export type SsoToggle = "enabled" | "require_sso" | "idp_enforces_mfa"

const PLAN_TEXT = "Available on the Professional and Teams plans."

function Row({
    id,
    title,
    text,
    checked,
    disabled,
    busy,
    onChange,
}: {
    id: string
    title: string
    text: React.ReactNode
    checked: boolean
    disabled: boolean
    busy: boolean
    onChange: (value: boolean) => void
}) {
    return (
        <div className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
            <div className="min-w-0 space-y-0.5">
                <Label htmlFor={id} className={cn(disabled && "text-muted-foreground")}>
                    {title}
                </Label>
                <div className="text-xs text-muted-foreground">{text}</div>
            </div>
            <div className="flex items-center gap-2">
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                <Switch id={id} checked={checked} disabled={disabled || busy} onCheckedChange={onChange} />
            </div>
        </div>
    )
}

/**
 * Turn SSO on, require it, and trust the IdP's MFA. Each switch saves at once (the form above must be saved first).
 * Requiring SSO asks for a confirmation first: webmail password sign-in is refused from then on.
 */
export function SwitchesCard({
    settings,
    dirty,
    busy,
    onToggle,
}: {
    settings: SsoSettings
    /** Unsaved changes in the form: the switches wait for Save. */
    dirty: boolean
    busy: SsoToggle | null
    onToggle: (key: SsoToggle, value: boolean) => void
}) {
    const [confirmRequire, setConfirmRequire] = React.useState(false)
    const c = settings.config
    const locked = !c || dirty
    const lockedText = !c ? "Save the identity provider first." : "Save your changes first."

    return (
        <Section title="Sign-in" description="What mailbox users see on the webmail sign-in page.">
            <div className="divide-y divide-border/70">
                <Row
                    id="sso-enabled"
                    title="Offer single sign-on"
                    text={
                        !settings.available && !c?.enabled
                            ? PLAN_TEXT
                            : locked
                              ? lockedText
                              : "Mailboxes on the picked domains see “Continue with SSO” on the sign-in page. Turning it on checks your provider's configuration."
                    }
                    checked={!!c?.enabled}
                    disabled={locked || (!settings.available && !c?.enabled)}
                    busy={busy === "enabled"}
                    onChange={(v) => onToggle("enabled", v)}
                />
                <Row
                    id="sso-require"
                    title="Require single sign-on"
                    text={
                        !settings.available && !c?.require_sso
                            ? PLAN_TEXT
                            : !c?.enabled
                              ? "Turn single sign-on on first."
                              : "Webmail password and passkey sign-in are refused for these mailboxes. Mail apps (IMAP/SMTP) keep working."
                    }
                    checked={!!c?.require_sso}
                    disabled={locked || !c?.enabled || (!settings.available && !c?.require_sso)}
                    busy={busy === "require_sso"}
                    onChange={(v) => (v ? setConfirmRequire(true) : onToggle("require_sso", false))}
                />
                <Row
                    id="sso-mfa"
                    title="Our identity provider enforces MFA"
                    text="Skip the mailbox's own authenticator code after an SSO sign-in. Leave off unless your provider really requires MFA for everyone."
                    checked={!!c?.idp_enforces_mfa}
                    disabled={locked}
                    busy={busy === "idp_enforces_mfa"}
                    onChange={(v) => onToggle("idp_enforces_mfa", v)}
                />
            </div>

            <AlertDialog open={confirmRequire} onOpenChange={setConfirmRequire}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Require single sign-on?</AlertDialogTitle>
                        <AlertDialogDescription asChild>
                            <div className="space-y-2 text-sm text-muted-foreground">
                                <p>Mailboxes on the picked domains can then sign in to webmail only with your identity provider:</p>
                                <ul className="list-disc space-y-1 pl-5">
                                    <li>Webmail sign-in with a password or a passkey is refused.</li>
                                    <li>Mail apps (IMAP/SMTP: Outlook, Apple Mail, Thunderbird, phones) keep working with the mailbox password.</li>
                                    <li>
                                        {settings.owner_break_glass ? <>Your own mailbox ({settings.owner_break_glass})</> : "The organization's owner"}
                                        {c?.break_glass_emails.length ? ` and the ${c.break_glass_emails.length} break-glass ${c.break_glass_emails.length === 1 ? "mailbox" : "mailboxes"}` : ""} still
                                        sign in with a password.
                                    </li>
                                    <li>You can turn this off here at any time; it applies at once.</li>
                                </ul>
                            </div>
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                setConfirmRequire(false)
                                onToggle("require_sso", true)
                            }}
                        >
                            Require SSO
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Section>
    )
}
