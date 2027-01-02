"use client"

import * as React from "react"
import moment from "moment"
import { Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState, Pill, RowsSkeleton, Section, type Tone } from "../../_components/kit"
import { API } from "@/lib/api/handler"
import type { SsoAuditEntry } from "@/lib/types/sso"
import { AUDIT_EVENTS, SIGN_IN_ERRORS } from "../_lib/presets"

const PAGE = 50

const EVENT_TONE: Record<string, Tone> = {
    sign_in: "green",
    sign_in_failed: "red",
    break_glass_sign_in: "amber",
    password_refused: "amber",
    settings_deleted: "red",
}

/** A short line for an entry's detail (what changed, why it failed…). */
function detailText(entry: SsoAuditEntry): string {
    const d = entry.detail ?? {}
    const parts: string[] = []
    if (Array.isArray(d.changed) && d.changed.length) parts.push(`Changed: ${d.changed.join(", ")}`)
    if (typeof d.enabled === "boolean" && entry.event !== "test") parts.push(d.enabled ? "on" : "off")
    if (typeof d.require_sso === "boolean") parts.push(d.require_sso ? "required" : "not required")
    if (d.cleared === true) parts.push("removed")
    if (entry.event === "test") {
        if (d.ok === true) parts.push("all checks passed")
        else if (Array.isArray(d.failed) && d.failed.length) parts.push(`failed: ${d.failed.join(", ")}`)
        else if (d.ok === false) parts.push("failed")
    }
    if (d.provider === "saml" || d.provider === "oidc") parts.push(d.provider === "saml" ? "SAML" : "OIDC")
    if (typeof d.idp_entity_id === "string") parts.push(`IdP ${d.idp_entity_id}`)
    if (Array.isArray(d.idp_certs)) parts.push(`${d.idp_certs.length} ${d.idp_certs.length === 1 ? "certificate" : "certificates"}`)
    if (typeof d.sign_requests === "boolean") parts.push(d.sign_requests ? "signed requests" : "unsigned requests")
    if (d.sp_key_created === true) parts.push("AirSend signing key created")
    if (typeof d.reason === "string") parts.push(SIGN_IN_ERRORS[d.reason] ?? d.reason)
    if (typeof d.message === "string" && d.message && typeof d.reason !== "string") parts.push(d.message)
    if (d.mfa_by_idp === true) parts.push("MFA by the identity provider")
    if (typeof d.origin === "string") parts.push(d.origin.replace(/^https?:\/\//, ""))
    return parts.join(" · ")
}

/** Settings changes, tests and sign-ins, newest first, 50 at a time ("Show older" pages back). */
export function AuditLog({ orgId, refreshKey }: { orgId: string; refreshKey: number }) {
    const [entries, setEntries] = React.useState<SsoAuditEntry[] | null>(null)
    const [error, setError] = React.useState<string | null>(null)
    const [more, setMore] = React.useState(false)
    const [loadingMore, setLoadingMore] = React.useState(false)
    const [tick, setTick] = React.useState(0)

    React.useEffect(() => {
        let alive = true
        API.adminGetOrgSsoAudit(orgId, { limit: PAGE })
            .then((list) => {
                if (!alive) return
                setEntries(list)
                setMore(list.length === PAGE)
                setError(null)
            })
            .catch((e) => alive && setError(e?.response?.data?.message || e?.message || "Could not load the audit log"))
        return () => {
            alive = false
        }
    }, [orgId, refreshKey, tick])

    const older = async () => {
        const last = entries?.[entries.length - 1]
        if (!last) return
        setLoadingMore(true)
        try {
            const list = await API.adminGetOrgSsoAudit(orgId, { limit: PAGE, before: last.id })
            setEntries((prev) => [...(prev ?? []), ...list])
            setMore(list.length === PAGE)
        } catch (e: unknown) {
            setError((e as { message?: string })?.message || "Could not load older entries")
        } finally {
            setLoadingMore(false)
        }
    }

    return (
        <Section
            title="Audit log"
            description="Settings changes, tests and sign-ins. Kept for a year."
            actions={
                <Button variant="ghost" size="sm" onClick={() => setTick((n) => n + 1)} aria-label="Refresh the audit log">
                    <RefreshCw className="h-3.5 w-3.5" />
                </Button>
            }
            flush
        >
            {entries === null && !error ? (
                <RowsSkeleton rows={3} />
            ) : error && !entries?.length ? (
                <EmptyState title="Could not load the audit log" description={error} />
            ) : !entries?.length ? (
                <EmptyState title="Nothing yet" description="Changes to these settings and every SSO sign-in show up here." />
            ) : (
                <>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="hover:bg-transparent">
                                    <TableHead className="pl-5">When</TableHead>
                                    <TableHead>Event</TableHead>
                                    <TableHead>Who</TableHead>
                                    <TableHead>Details</TableHead>
                                    <TableHead className="pr-5">IP</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {entries.map((e) => (
                                    <TableRow key={e.id}>
                                        <TableCell className="whitespace-nowrap pl-5 text-xs" title={new Date(e.created_at).toLocaleString()}>
                                            {moment(e.created_at).fromNow()}
                                        </TableCell>
                                        <TableCell>
                                            <Pill tone={EVENT_TONE[e.event] ?? "neutral"}>{AUDIT_EVENTS[e.event] ?? e.event}</Pill>
                                        </TableCell>
                                        <TableCell className="text-xs">{e.email ?? e.actor ?? "—"}</TableCell>
                                        <TableCell className="max-w-[360px] text-xs text-muted-foreground">{detailText(e) || "—"}</TableCell>
                                        <TableCell className="pr-5 font-mono text-[11px] text-muted-foreground">{e.ip ?? "—"}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    {more && (
                        <div className="flex justify-center border-t border-border/70 px-5 py-3">
                            <Button variant="outline" size="sm" onClick={() => void older()} disabled={loadingMore}>
                                {loadingMore && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                                Show older
                            </Button>
                        </div>
                    )}
                </>
            )}
        </Section>
    )
}
