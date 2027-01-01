"use client"

import * as React from "react"
import { Loader2, SlidersHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Section } from "@/components/h-panel/kit"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"

export interface OrgMailboxLimits {
    aliases_allowed: boolean
    /** null = unlimited */
    max_aliases: number | null
    forwarding_allowed: boolean
    catch_all_allowed: boolean
    mail_merge_allowed: boolean
    auto_follow_up_allowed: boolean
}

const DEFAULTS: OrgMailboxLimits = {
    aliases_allowed: false,
    max_aliases: null,
    forwarding_allowed: true,
    catch_all_allowed: false,
    mail_merge_allowed: false,
    auto_follow_up_allowed: true,
}

/**
 * What the mailbox's owner may do by themselves (account_settings.org_limits, enforced by the API): add aliases (how
 * many; empty = unlimited), have mail forwarded (the forwarding the admin set up: the owner never adds any; off also
 * stops forwards already set up), make this mailbox the domain's
 * catch-all, send mail merges (off pauses a running one), send follow-ups automatically (reminders stay). Saved on its
 * own, apart from the settings form above.
 */
export function LimitsSection({ account, initial }: { account: string; initial?: Partial<OrgMailboxLimits> | null }) {
    const { toast } = useToast()
    const start = React.useMemo(() => ({ ...DEFAULTS, ...(initial ?? {}) }), [initial])
    const [limits, setLimits] = React.useState<OrgMailboxLimits>(start)
    const [maxText, setMaxText] = React.useState(start.max_aliases === null ? "" : String(start.max_aliases))
    const [saving, setSaving] = React.useState(false)

    React.useEffect(() => {
        setLimits(start)
        setMaxText(start.max_aliases === null ? "" : String(start.max_aliases))
    }, [start])

    const maxValid = maxText.trim() === "" || (/^\d+$/.test(maxText.trim()) && Number(maxText) <= 100)

    const save = async () => {
        if (!maxValid) return
        setSaving(true)
        try {
            const org_limits = { ...limits, max_aliases: maxText.trim() === "" ? null : Number(maxText) }
            const { data } = await API.handleUpdateAccountSettings(account, { org_limits })
            if (!data?.success) throw new Error(data?.message || "Could not save the limits")
            setLimits(org_limits)
            toast({ title: "Limits saved", description: account })
        } catch (error: any) {
            toast({ title: "Could not save the limits", description: error?.response?.data?.message || error?.message, variant: "destructive" })
        } finally {
            setSaving(false)
        }
    }

    const row = (label: string, description: string, control: React.ReactNode) => (
        <div className="flex items-start justify-between gap-4 py-3">
            <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">{description}</p>
            </div>
            <div className="shrink-0">{control}</div>
        </div>
    )

    return (
        <Section title="Limits" description="What the owner of this mailbox may do by themselves.">
            <div className="divide-y divide-border/60">
                <div className="py-3">
                    {row(
                        "Add aliases",
                        "Let the owner add aliases on this organization's domains in their own settings. Off: you manage them.",
                        <Switch
                            checked={limits.aliases_allowed}
                            onCheckedChange={(v) => setLimits((l) => ({ ...l, aliases_allowed: v }))}
                            aria-label="Owner may add aliases"
                        />,
                    )}
                    {limits.aliases_allowed && (
                        <div className="flex flex-wrap items-center gap-2 pb-1">
                            <Label htmlFor="limit-max-aliases" className="text-xs text-muted-foreground">Most aliases</Label>
                            <Input
                                id="limit-max-aliases"
                                inputMode="numeric"
                                value={maxText}
                                onChange={(e) => setMaxText(e.target.value.replace(/[^\d]/g, ""))}
                                placeholder="Unlimited"
                                className="h-8 w-28 text-sm"
                            />
                            <span className="text-xs text-muted-foreground">Empty means unlimited (up to 100).</span>
                            {!maxValid && <span className="text-xs text-destructive">Enter 0 to 100, or leave it empty.</span>}
                        </div>
                    )}
                </div>
                {row(
                    "Forward mail",
                    "Let mail to this mailbox be forwarded as you set it up. The owner never adds forwarding themselves. Off stops forwards already set up, too.",
                    <Switch
                        checked={limits.forwarding_allowed}
                        onCheckedChange={(v) => setLimits((l) => ({ ...l, forwarding_allowed: v }))}
                        aria-label="Owner may forward mail"
                    />,
                )}
                {row(
                    "Set the catch-all",
                    "Let the owner make this mailbox receive mail sent to unknown addresses of its domain, or stop it. They can't take it from another mailbox.",
                    <Switch
                        checked={limits.catch_all_allowed}
                        onCheckedChange={(v) => setLimits((l) => ({ ...l, catch_all_allowed: v }))}
                        aria-label="Owner may set the catch-all"
                    />,
                )}
                {row(
                    "Mail merge",
                    "Let the owner send mail merges: one personal message to each person on a list. Off pauses a mail merge that is sending.",
                    <Switch
                        checked={limits.mail_merge_allowed}
                        onCheckedChange={(v) => setLimits((l) => ({ ...l, mail_merge_allowed: v }))}
                        aria-label="Owner may send mail merges"
                    />,
                )}
                {row(
                    "Automatic follow-ups",
                    "Let the owner have a follow-up sent for them when nobody replied. Reminders work either way.",
                    <Switch
                        checked={limits.auto_follow_up_allowed}
                        onCheckedChange={(v) => setLimits((l) => ({ ...l, auto_follow_up_allowed: v }))}
                        aria-label="Owner may send automatic follow-ups"
                    />,
                )}
            </div>
            <div className="flex justify-end pt-3">
                <Button size="sm" onClick={save} disabled={saving || !maxValid}>
                    {saving ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />}
                    Save limits
                </Button>
            </div>
        </Section>
    )
}
