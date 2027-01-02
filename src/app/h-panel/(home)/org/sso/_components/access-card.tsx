"use client"

import * as React from "react"
import Link from "next/link"
import { Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Pill, Section } from "../../_components/kit"
import type { SsoSettings } from "@/lib/types/sso"
import { isEmail, type SsoDraft } from "../_lib/draft"

const MAX_BREAK_GLASS = 5

/**
 * Who signs in with SSO (mailboxes on the picked domains: verified domains of this organization only) and who keeps
 * password sign-in whatever happens (up to 5 break-glass mailboxes, plus the owner's own address).
 */
export function AccessCard({
    settings,
    draft,
    onChange,
    disabled,
}: {
    settings: SsoSettings
    draft: SsoDraft
    onChange: (change: Partial<SsoDraft>) => void
    disabled?: boolean
}) {
    const [email, setEmail] = React.useState("")
    const [error, setError] = React.useState<string | null>(null)
    const picked = new Set(draft.allowed_domain_ids)
    const selectableDomains = settings.domains.filter((d) => d.selectable).map((d) => d.domain_name.toLowerCase())

    const toggleDomain = (id: string, on: boolean) => {
        const next = on ? [...draft.allowed_domain_ids, id] : draft.allowed_domain_ids.filter((x) => x !== id)
        onChange({ allowed_domain_ids: next })
    }

    const addEmail = () => {
        const value = email.trim().toLowerCase()
        if (!value) return
        if (!isEmail(value)) return setError("Enter a mailbox address.")
        if (draft.break_glass_emails.includes(value)) return setError("Already in the list.")
        if (draft.break_glass_emails.length >= MAX_BREAK_GLASS) return setError(`At most ${MAX_BREAK_GLASS} break-glass mailboxes.`)
        const domain = value.split("@")[1]
        if (selectableDomains.length && !selectableDomains.includes(domain)) return setError("Pick a mailbox on one of this organization's verified domains.")
        onChange({ break_glass_emails: [...draft.break_glass_emails, value] })
        setEmail("")
        setError(null)
    }

    return (
        <Section title="Who signs in with SSO" description="Mailboxes on the domains you pick sign in to webmail with your identity provider.">
            <fieldset disabled={disabled} className="space-y-6">
                <div className="space-y-2">
                    <p className="text-sm font-medium">Domains</p>
                    {settings.domains.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                            This organization has no domains yet. <Link href="/h-panel/org/domains" className="underline underline-offset-4">Add and verify one</Link> first.
                        </p>
                    ) : (
                        <ul className="divide-y divide-border/70 rounded-lg border border-border/70">
                            {settings.domains.map((d) => {
                                const id = `sso-domain-${d.id}`
                                return (
                                    <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                                        <div className="flex items-center gap-2.5">
                                            <Checkbox
                                                id={id}
                                                checked={picked.has(d.id)}
                                                disabled={!d.selectable && !picked.has(d.id)}
                                                onCheckedChange={(v) => toggleDomain(d.id, v === true)}
                                            />
                                            <Label htmlFor={id} className="font-normal">
                                                {d.domain_name}
                                            </Label>
                                        </div>
                                        {!d.selectable && <Pill tone="amber">Verify first</Pill>}
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                    <p className="text-[11px] text-muted-foreground">
                        Nobody gets a new mailbox: the e-mail your identity provider confirms must be an existing mailbox on one of these domains.
                    </p>
                </div>

                <div className="space-y-2">
                    <p className="text-sm font-medium">Break-glass mailboxes</p>
                    <p className="text-xs text-muted-foreground">
                        They keep password (and authenticator) sign-in even when SSO is required, so someone can still get in if your identity provider is down.
                        Up to {MAX_BREAK_GLASS}; each such sign-in is written to the audit log.
                    </p>
                    {settings.owner_break_glass && (
                        <p className="text-xs text-muted-foreground">
                            Your own mailbox <span className="font-medium text-foreground">{settings.owner_break_glass}</span> always keeps its password.
                        </p>
                    )}
                    {draft.break_glass_emails.length > 0 && (
                        <ul className="flex flex-wrap gap-1.5">
                            {draft.break_glass_emails.map((e) => (
                                <li key={e} className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/40 py-0.5 pl-2.5 pr-1 text-xs">
                                    {e}
                                    <button
                                        type="button"
                                        aria-label={`Remove ${e}`}
                                        className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                        onClick={() => onChange({ break_glass_emails: draft.break_glass_emails.filter((x) => x !== e) })}
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                    {draft.break_glass_emails.length < MAX_BREAK_GLASS && (
                        <div className="flex max-w-md items-center gap-2">
                            <Input
                                type="email"
                                aria-label="Break-glass mailbox"
                                placeholder="it-admin@yourcompany.com"
                                value={email}
                                aria-invalid={!!error}
                                onChange={(e) => {
                                    setEmail(e.target.value)
                                    setError(null)
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault()
                                        addEmail()
                                    }
                                }}
                            />
                            <Button type="button" variant="outline" size="sm" onClick={addEmail}>
                                <Plus className="mr-1 h-3.5 w-3.5" />
                                Add
                            </Button>
                        </div>
                    )}
                    {error && <p className="text-xs text-red-600">{error}</p>}
                </div>
            </fieldset>
        </Section>
    )
}
