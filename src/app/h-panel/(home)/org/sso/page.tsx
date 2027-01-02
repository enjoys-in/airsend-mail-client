"use client"

import * as React from "react"
import Link from "next/link"
import { AlertTriangle, Building2, KeyRound, Loader2, RefreshCw, ShieldOff, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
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
import { API } from "@/lib/api/handler"
import { useAdminCacheTick } from "@/hooks/use-cached-api"
import type { SsoSettings, SsoTestResult } from "@/lib/types/sso"
import { EmptyState, FormActions, OrgPage, PageHeader, Panel, Section, SplitForm } from "../_components/kit"
import type { IOrganization } from "../_lib/types"
import { AccessCard } from "./_components/access-card"
import { AuditLog } from "./_components/audit-log"
import { ProviderCard } from "./_components/provider-card"
import { StatusPanel } from "./_components/status-panel"
import { SwitchesCard, type SsoToggle } from "./_components/switches-card"
import { draftFrom, draftProblem, inputFrom, type SsoDraft } from "./_lib/draft"
import { rememberSsoSupported } from "./_lib/use-sso-supported"

type Load =
    | { kind: "loading" }
    | { kind: "unsupported" }
    | { kind: "forbidden"; message: string }
    | { kind: "error"; message: string }
    | { kind: "ready"; settings: SsoSettings }

const PLAN_MESSAGE = "Single sign-on is part of the Professional and Teams plans."

const statusOf = (error: unknown) => (error as { response?: { status?: number } })?.response?.status
const messageOf = (error: unknown, fallback: string) =>
    (error as { response?: { data?: { message?: string } } })?.response?.data?.message || (error instanceof Error && error.message) || fallback

/** A refusal for the plan reads like the footer switch: "Professional and Teams plans". */
function saveError(error: unknown): string {
    const message = messageOf(error, "Try again.")
    if (statusOf(error) === 403 && /plan/i.test(message)) return PLAN_MESSAGE
    return message
}

/**
 * Organization > Single sign-on: the organization's mailboxes sign in to webmail with its own identity provider
 * (OpenID Connect or SAML; BYOK), optionally required, with break-glass mailboxes, a connection test and an audit log
 * (airsend-api docs/sso.md). The organization's owner only (the API answers 403 to anyone else); not set up yet is an
 * empty form; an API without these endpoints (404) shows nothing to set up. The h-panel admin login is not affected.
 */
export default function SsoPage() {
    const { toast } = useToast()
    const [orgs, setOrgs] = React.useState<IOrganization[] | null>(null)
    const [orgId, setOrgId] = React.useState("")
    const [load, setLoad] = React.useState<Load>({ kind: "loading" })
    const [draft, setDraft] = React.useState<SsoDraft | null>(null)
    const [saving, setSaving] = React.useState(false)
    const [toggling, setToggling] = React.useState<SsoToggle | null>(null)
    const [testing, setTesting] = React.useState(false)
    const [testResult, setTestResult] = React.useState<SsoTestResult | null>(null)
    const [confirmDelete, setConfirmDelete] = React.useState(false)
    const [deleting, setDeleting] = React.useState(false)
    const [auditKey, setAuditKey] = React.useState(0)
    const [showProblem, setShowProblem] = React.useState(false)

    const cacheTick = useAdminCacheTick()
    React.useEffect(() => {
        API.getOrganizations()
            .then((res) => {
                const list: IOrganization[] = Array.isArray(res?.data?.result) ? res.data.result : Array.isArray(res?.data) ? res.data : []
                setOrgs(list)
                setOrgId((prev) => (prev && list.some((o) => String(o.id) === prev) ? prev : list[0] ? String(list[0].id) : ""))
            })
            .catch(() => setOrgs((prev) => prev ?? []))
    }, [cacheTick])

    const apply = React.useCallback((settings: SsoSettings) => {
        setLoad({ kind: "ready", settings })
        setDraft(draftFrom(settings))
        setShowProblem(false)
    }, [])

    // Asked again for another organization or Try again (`loadTick`)
    const [loadTick, setLoadTick] = React.useState(0)
    React.useEffect(() => {
        if (!orgId) return
        let alive = true
        API.adminGetOrgSso(orgId)
            .then((settings) => {
                if (!alive) return
                rememberSsoSupported(true)
                apply(settings)
            })
            .catch((error) => {
                if (!alive) return
                const status = statusOf(error)
                if (status === 404) {
                    rememberSsoSupported(false)
                    setLoad({ kind: "unsupported" })
                } else if (status === 403) {
                    setLoad({ kind: "forbidden", message: messageOf(error, "You can't manage this organization.") })
                } else {
                    setLoad({ kind: "error", message: messageOf(error, "Could not load single sign-on") })
                }
            })
        return () => {
            alive = false
        }
    }, [orgId, loadTick, apply])

    /** Another organization (or Try again): its settings load from scratch. */
    const reload = (id: string) => {
        setLoad({ kind: "loading" })
        setTestResult(null)
        if (id === orgId) setLoadTick((n) => n + 1)
        else setOrgId(id)
    }

    const settings = load.kind === "ready" ? load.settings : null
    const input = settings && draft ? inputFrom(draft, settings) : {}
    const dirty = !!settings && (!settings.configured || Object.keys(input).length > 0)
    const problem = settings && draft ? draftProblem(draft, settings) : null
    const busy = saving || toggling !== null || deleting

    const patch = (change: Partial<SsoDraft>) => setDraft((d) => (d ? { ...d, ...change } : d))

    const save = async () => {
        if (!settings || !draft) return
        if (problem) {
            setShowProblem(true)
            return
        }
        setSaving(true)
        try {
            const next = await API.adminSaveOrgSso(orgId, input)
            apply(next)
            setAuditKey((n) => n + 1)
            toast({ title: "Single sign-on saved", description: next.config?.enabled ? undefined : "Test the connection, then turn it on below." })
        } catch (error) {
            toast({ title: "Could not save single sign-on", description: saveError(error), variant: "destructive" })
        } finally {
            setSaving(false)
        }
    }

    const toggle = async (key: SsoToggle, value: boolean) => {
        setToggling(key)
        try {
            const next = await API.adminSaveOrgSso(orgId, { [key]: value })
            apply(next)
            setAuditKey((n) => n + 1)
            const titles: Record<SsoToggle, [string, string]> = {
                enabled: ["Single sign-on is on", "Single sign-on is off"],
                require_sso: ["Single sign-on is required", "Password sign-in works again"],
                idp_enforces_mfa: ["MFA left to your identity provider", "Authenticator codes asked after SSO"],
            }
            toast({ title: titles[key][value ? 0 : 1] })
        } catch (error) {
            toast({ title: "Could not change single sign-on", description: saveError(error), variant: "destructive" })
        } finally {
            setToggling(null)
        }
    }

    const test = async () => {
        if (!settings || !draft) return
        setTesting(true)
        try {
            // An OIDC issuer typed but not saved yet is tested as typed; otherwise the saved settings
            const issuer = draft.provider === "oidc" ? draft.issuer.trim() : ""
            const body = issuer && (!settings.configured || issuer !== (settings.config?.issuer ?? "")) ? { issuer } : {}
            const result = await API.adminTestOrgSso(orgId, body)
            setTestResult(result)
            setAuditKey((n) => n + 1)
        } catch (error) {
            toast({ title: "Could not test the connection", description: messageOf(error, "Try again."), variant: "destructive" })
        } finally {
            setTesting(false)
        }
    }

    const remove = async () => {
        setDeleting(true)
        try {
            const next = await API.adminDeleteOrgSso(orgId)
            apply(next)
            setTestResult(null)
            setAuditKey((n) => n + 1)
            toast({ title: "Single sign-on removed", description: "Password sign-in works again for every mailbox." })
        } catch (error) {
            toast({ title: "Could not remove single sign-on", description: messageOf(error, "Try again."), variant: "destructive" })
        } finally {
            setDeleting(false)
            setConfirmDelete(false)
        }
    }

    const canTest = !!settings && (settings.configured || (draft?.provider === "oidc" && /^https:\/\//i.test(draft.issuer.trim())))

    return (
        <OrgPage>
            <PageHeader
                title="Single sign-on"
                description="Let your organization's mailbox users sign in to webmail with your identity provider: Okta, Microsoft Entra ID, Google Workspace and others."
                actions={
                    orgs && orgs.length > 1 ? (
                        <Select value={orgId} onValueChange={reload} disabled={busy}>
                            <SelectTrigger className="w-56" aria-label="Organization">
                                <SelectValue placeholder="Choose an organization" />
                            </SelectTrigger>
                            <SelectContent>
                                {orgs.map((o) => (
                                    <SelectItem key={o.id} value={String(o.id)}>
                                        {o.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    ) : null
                }
            />

            {orgs && orgs.length === 0 ? (
                <Panel>
                    <EmptyState
                        icon={Building2}
                        title="No organization yet"
                        description="Single sign-on belongs to an organization. Create one and verify its domain first."
                        action={
                            <Button asChild size="sm">
                                <Link href="/h-panel/org/create">Create organization</Link>
                            </Button>
                        }
                    />
                </Panel>
            ) : load.kind === "unsupported" ? (
                <Panel>
                    <EmptyState icon={KeyRound} title="Not available yet" description="Single sign-on isn't available on this server yet." />
                </Panel>
            ) : load.kind === "forbidden" ? (
                <Panel>
                    <EmptyState icon={ShieldOff} title="Only the owner can set this up" description={`${load.message} Single sign-on is managed by the organization's owner.`} />
                </Panel>
            ) : load.kind === "error" ? (
                <Panel>
                    <EmptyState
                        icon={AlertTriangle}
                        title="Could not load single sign-on"
                        description={load.message}
                        action={
                            <Button variant="outline" size="sm" onClick={() => orgId && reload(orgId)}>
                                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                                Try again
                            </Button>
                        }
                    />
                </Panel>
            ) : load.kind === "loading" || !orgs || !settings || !draft ? (
                <div className="space-y-5">
                    <Skeleton className="h-64 w-full rounded-xl" />
                    <Skeleton className="h-48 w-full rounded-xl" />
                </div>
            ) : (
                <SplitForm
                    aside={<StatusPanel settings={settings} result={testResult} testing={testing} onTest={() => void test()} canTest={canTest && !busy} />}
                >
                    {!settings.available && (
                        <Panel className="flex items-start gap-3 border-amber-500/30 bg-amber-500/5 p-4">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                            <div className="space-y-0.5 text-sm">
                                <p className="font-medium">{PLAN_MESSAGE}</p>
                                <p className="text-xs text-muted-foreground">
                                    You can prepare and test the settings now; turning single sign-on on needs one of those plans.
                                    {settings.config?.enabled && " While the plan doesn't include it, SSO isn't offered and password sign-in works for everyone."}
                                </p>
                            </div>
                        </Panel>
                    )}

                    <ProviderCard key={`provider-${orgId}`} settings={settings} draft={draft} onChange={patch} disabled={busy} />
                    <AccessCard key={`access-${orgId}`} settings={settings} draft={draft} onChange={patch} disabled={busy} />

                    <div className="flex flex-wrap items-center gap-3">
                        <FormActions>
                            <Button onClick={() => void save()} disabled={busy || (settings.configured && !dirty)}>
                                {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                                {settings.configured ? "Save changes" : "Save"}
                            </Button>
                            {settings.configured && dirty && (
                                <Button variant="ghost" onClick={() => apply(settings)} disabled={busy}>
                                    Discard
                                </Button>
                            )}
                        </FormActions>
                        {showProblem && problem && <p className="text-xs text-red-600">{problem}</p>}
                    </div>

                    <SwitchesCard settings={settings} dirty={settings.configured && dirty} busy={toggling} onToggle={(k, v) => void toggle(k, v)} />

                    <AuditLog orgId={orgId} refreshKey={auditKey} />

                    {settings.configured && (
                        <Section title="Remove single sign-on" description="Deletes these settings and the saved client secret. Password sign-in works again at once.">
                            <Button variant="outline" className="text-red-600 hover:text-red-700" onClick={() => setConfirmDelete(true)} disabled={busy}>
                                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                Remove single sign-on
                            </Button>
                        </Section>
                    )}
                </SplitForm>
            )}

            <AlertDialog open={confirmDelete} onOpenChange={(v) => !deleting && setConfirmDelete(v)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Remove single sign-on?</AlertDialogTitle>
                        <AlertDialogDescription>
                            The settings and the saved client secret are deleted. Every mailbox signs in to webmail with its password again, starting now. The
                            audit log is kept.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-600 text-white hover:bg-red-700"
                            disabled={deleting}
                            onClick={(e) => {
                                e.preventDefault()
                                void remove()
                            }}
                        >
                            {deleting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                            Remove
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </OrgPage>
    )
}
