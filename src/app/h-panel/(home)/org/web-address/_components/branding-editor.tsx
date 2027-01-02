"use client"

import * as React from "react"
import { Loader2, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { Section } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { ACCENT_SWATCHES } from "@/lib/themes/appearance"
import { isValidHexColor } from "@/lib/themes/theme-catalog"
import { cn } from "@/lib/utils"
import { AssetField } from "./asset-field"
import { LoginPreview } from "./login-preview"
import {
    TITLE_MAX,
    WELCOME_MAX,
    brandingChanges,
    brandingProblems,
    normalizeBranding,
    type Branding,
    type WebDomainState,
} from "../_lib/types"

function FieldError({ message }: { message?: string }) {
    return message ? <p className="text-xs text-red-600 dark:text-red-400">{message}</p> : null
}

/** Warns before the tab is closed or reloaded with unsaved changes. */
function useLeaveWarning(dirty: boolean) {
    React.useEffect(() => {
        if (!dirty) return
        const warn = (e: BeforeUnloadEvent) => {
            e.preventDefault()
            e.returnValue = ""
        }
        window.addEventListener("beforeunload", warn)
        return () => window.removeEventListener("beforeunload", warn)
    }, [dirty])
}

/**
 * The sign-in page look: images, accent colour, texts, links and the "Powered by AirSend" footer (hideable on
 * Professional and Teams), with a live preview of the unsaved values. Uploads give a URL at once; Save stores them.
 */
export function BrandingEditor({
    orgId,
    orgName,
    state,
    onSaved,
}: {
    orgId: string
    orgName: string
    state: WebDomainState
    onSaved: (branding: Branding) => void
}) {
    const { toast } = useToast()
    const saved = state.branding
    const [draft, setDraft] = React.useState<Branding>(saved)
    const [saving, setSaving] = React.useState(false)
    const [showErrors, setShowErrors] = React.useState(false)

    // (The page remounts this per organization, so the draft starts from that organization's stored look.)

    const changes = React.useMemo(() => brandingChanges(saved, draft), [saved, draft])
    const dirty = Object.keys(changes).length > 0
    const problems = React.useMemo(() => brandingProblems(draft), [draft])
    const hasProblems = Object.keys(problems).length > 0
    useLeaveWarning(dirty)

    const set = <K extends keyof Branding>(key: K, value: Branding[K]) => setDraft((d) => ({ ...d, [key]: value }))
    const text = (key: keyof Branding) => (typeof draft[key] === "string" ? (draft[key] as string) : "")
    const err = (key: keyof Branding) => (showErrors || text(key) ? problems[key] : undefined)

    const save = async () => {
        if (hasProblems) {
            setShowErrors(true)
            toast({ title: "Check the highlighted fields", variant: "destructive" })
            return
        }
        setSaving(true)
        try {
            const result = await API.adminUpdateOrgBranding(orgId, changes)
            onSaved(result)
            setDraft(result)
            setShowErrors(false)
            toast({ title: "Sign-in page saved", description: state.hostname ? `Live at ${state.hostname} within a few minutes.` : undefined })
        } catch (error: any) {
            const status = error?.response?.status
            toast({
                title: "Could not save the sign-in page",
                description:
                    status === 403 && changes.hide_powered_by
                        ? "Hiding “Powered by AirSend” needs the Professional or Teams plan."
                        : error?.response?.data?.message || error?.message,
                variant: "destructive",
            })
        } finally {
            setSaving(false)
        }
    }

    const accent = draft.accent_color ?? ""
    const accentValid = isValidHexColor(accent)
    const hidePoweredBy = !!draft.hide_powered_by && state.footer_removable
    const preview = React.useMemo(
        () => ({ orgName, branding: normalizeBranding(draft), poweredBy: !hidePoweredBy }),
        [orgName, draft, hidePoweredBy]
    )

    return (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
            <div className="min-w-0 space-y-5">
                <Section
                    title="Sign-in page"
                    description={
                        state.hostname
                            ? `What people see at ${state.hostname}. Changes show there within a few minutes of saving.`
                            : "What people will see at your webmail address. You can set it up before the address is connected."
                    }
                    actions={
                        <>
                            <Button variant="ghost" size="sm" onClick={() => setDraft(saved)} disabled={!dirty || saving}>
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                Reset
                            </Button>
                            <Button size="sm" onClick={() => void save()} disabled={!dirty || saving}>
                                {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                                Save
                            </Button>
                        </>
                    }
                >
                    <div className="space-y-6">
                        <div className="grid gap-5 md:grid-cols-2">
                            <AssetField orgId={orgId} kind="logo_light" value={draft.logo_light_url} onChange={(v) => set("logo_light_url", v)} />
                            <AssetField orgId={orgId} kind="logo_dark" value={draft.logo_dark_url} onChange={(v) => set("logo_dark_url", v)} dark />
                            <AssetField orgId={orgId} kind="banner" value={draft.banner_url} onChange={(v) => set("banner_url", v)} />
                            <AssetField orgId={orgId} kind="favicon" value={draft.favicon_url} onChange={(v) => set("favicon_url", v)} />
                        </div>

                        <div className="space-y-2 border-t border-border/70 pt-5">
                            <Label htmlFor="brand-accent">Accent colour</Label>
                            <p className="text-xs text-muted-foreground">Sign-in button, links and focus rings. Empty keeps AirSend&apos;s.</p>
                            <div className="flex flex-wrap items-center gap-2">
                                <input
                                    type="color"
                                    aria-label="Pick the accent colour"
                                    value={accentValid ? accent : "#2563eb"}
                                    onChange={(e) => set("accent_color", e.target.value)}
                                    className="h-9 w-10 cursor-pointer rounded-md border border-input bg-background p-1"
                                />
                                <Input
                                    id="brand-accent"
                                    value={accent}
                                    onChange={(e) => {
                                        const v = e.target.value.trim()
                                        set("accent_color", v ? (v.startsWith("#") ? v : `#${v}`) : null)
                                    }}
                                    placeholder="#2563eb"
                                    maxLength={7}
                                    spellCheck={false}
                                    className="w-28 font-mono"
                                    aria-invalid={!!err("accent_color")}
                                />
                                {accent && (
                                    <Button type="button" variant="ghost" size="sm" onClick={() => set("accent_color", null)}>
                                        Default
                                    </Button>
                                )}
                                <div className="flex flex-wrap gap-1.5">
                                    {ACCENT_SWATCHES.map((s) => (
                                        <button
                                            key={s.hex}
                                            type="button"
                                            title={s.label}
                                            aria-label={s.label}
                                            onClick={() => set("accent_color", s.hex)}
                                            className={cn(
                                                "h-6 w-6 rounded-full border border-black/10 ring-offset-2 ring-offset-background transition",
                                                accent.toLowerCase() === s.hex ? "ring-2 ring-foreground" : "hover:scale-110"
                                            )}
                                            style={{ backgroundColor: s.hex }}
                                        />
                                    ))}
                                </div>
                            </div>
                            <FieldError message={err("accent_color")} />
                        </div>

                        <div className="grid gap-5 border-t border-border/70 pt-5 md:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="brand-title">Title</Label>
                                <Input
                                    id="brand-title"
                                    value={text("title")}
                                    onChange={(e) => set("title", e.target.value)}
                                    placeholder={`Sign in to ${orgName || "your organization"}`}
                                    maxLength={TITLE_MAX}
                                />
                                <FieldError message={err("title")} />
                            </div>
                            <div className="space-y-2 md:col-span-2">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="brand-welcome">Welcome text</Label>
                                    <span className={cn("text-xs tabular-nums", text("welcome_text").length > WELCOME_MAX ? "text-red-600" : "text-muted-foreground")}>
                                        {text("welcome_text").length}/{WELCOME_MAX}
                                    </span>
                                </div>
                                <Textarea
                                    id="brand-welcome"
                                    value={text("welcome_text")}
                                    onChange={(e) => set("welcome_text", e.target.value)}
                                    placeholder="Use your company email address and password."
                                    maxLength={WELCOME_MAX}
                                    rows={2}
                                    className="resize-none"
                                />
                                <FieldError message={err("welcome_text")} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="brand-support">Support link</Label>
                                <Input
                                    id="brand-support"
                                    type="url"
                                    value={text("support_url")}
                                    onChange={(e) => set("support_url", e.target.value)}
                                    placeholder="https://yourcompany.com/help"
                                    aria-invalid={!!err("support_url")}
                                />
                                <FieldError message={err("support_url")} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="brand-privacy">Privacy policy link</Label>
                                <Input
                                    id="brand-privacy"
                                    type="url"
                                    value={text("privacy_url")}
                                    onChange={(e) => set("privacy_url", e.target.value)}
                                    placeholder="https://yourcompany.com/privacy"
                                    aria-invalid={!!err("privacy_url")}
                                />
                                <FieldError message={err("privacy_url")} />
                            </div>
                        </div>

                        <div className="flex items-start justify-between gap-4 border-t border-border/70 pt-5">
                            <div className="min-w-0 space-y-0.5">
                                <Label htmlFor="brand-hide-powered" className={cn(!state.footer_removable && "text-muted-foreground")}>
                                    Hide “Powered by AirSend”
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    {state.footer_removable
                                        ? "Removes the small AirSend footer from your sign-in page."
                                        : "Available on the Professional and Teams plans."}
                                </p>
                            </div>
                            <Switch
                                id="brand-hide-powered"
                                checked={hidePoweredBy}
                                disabled={!state.footer_removable}
                                onCheckedChange={(v) => set("hide_powered_by", v)}
                            />
                        </div>
                    </div>
                </Section>
            </div>

            <aside className="min-w-0 xl:sticky xl:top-20">
                <LoginPreview brand={preview} hostname={state.hostname} />
            </aside>
        </div>
    )
}
