"use client"

import * as React from "react"
import Link from "next/link"
import moment from "moment"
import { ArrowRight, Info, Loader2, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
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
import { Section } from "@/components/h-panel/kit"
import { API } from "@/lib/api/handler"
import { DOMAIN_STATUS } from "@/lib/types/mail.interface"
import { apiErrorMessage, httpStatusOf, type DomainAliasesState } from "@/lib/types/domain-tools"
import { DomainStatusPill } from "../../../_components/domain-status"

export type AliasesLoad = { kind: "loading" } | { kind: "unsupported" } | { kind: "error"; message: string } | { kind: "ready"; data: DomainAliasesState }

const TITLE = "Alias domains"

/**
 * GET /domain/:id/aliases for the page: the banner (this domain is an alias) and the card (its aliases) share it.
 * A 404 (older API) is "unsupported": both stay hidden.
 */
export function useDomainAliases(domainId: string) {
    const [load, setLoad] = React.useState<AliasesLoad>({ kind: "loading" })
    const reload = React.useCallback(async () => {
        try {
            setLoad({ kind: "ready", data: await API.adminGetDomainAliases(domainId) })
        } catch (error) {
            if (httpStatusOf(error) === 404) setLoad({ kind: "unsupported" })
            else setLoad((prev) => (prev.kind === "ready" ? prev : { kind: "error", message: apiErrorMessage(error, "Could not load the alias domains") }))
        }
    }, [domainId])
    React.useEffect(() => {
        void reload()
    }, [reload])
    const set = React.useCallback((data: DomainAliasesState) => setLoad({ kind: "ready", data }), [])
    return { load, reload, set }
}

/** Confirm dialog for removing an alias: mail to the alias stops at once. */
function RemoveAliasDialog({
    alias,
    primary,
    onCancel,
    onConfirm,
}: {
    alias: string | null
    primary: string
    onCancel: () => void
    onConfirm: () => void
}) {
    return (
        <AlertDialog open={alias !== null} onOpenChange={(open) => !open && onCancel()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Remove {alias} as an alias?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Mail to …@{alias} stops being delivered to {primary} immediately: senders get it back as an unknown address. You can add the alias
                        again later.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction className="bg-red-600 text-white hover:bg-red-700" onClick={onConfirm}>
                        Remove alias
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}

/** On an alias domain's page: which domain receives its mail, with a link there and a way to stop. */
export function AliasOfBanner({ load, onChanged }: { load: AliasesLoad; onChanged: () => void }) {
    const { toast } = useToast()
    const [confirm, setConfirm] = React.useState(false)
    const [busy, setBusy] = React.useState(false)
    if (load.kind !== "ready" || !load.data.alias_of) return null
    const self = load.data.domain
    const primary = load.data.alias_of

    const remove = async () => {
        setConfirm(false)
        setBusy(true)
        try {
            await API.adminRemoveDomainAlias(primary.id, self.id)
            toast({ title: "Alias removed", description: `Mail to ${self.domain_name} is no longer delivered to ${primary.domain_name}.` })
            onChanged()
        } catch (error) {
            toast({ variant: "destructive", title: TITLE, description: apiErrorMessage(error, "Could not remove the alias") })
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-blue-500/25 bg-blue-500/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3 text-sm">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
                <div className="min-w-0 space-y-0.5">
                    <p>
                        This domain is an alias of{" "}
                        <Link href={`/h-panel/domains/${primary.id}`} className="font-medium underline underline-offset-4">
                            {primary.domain_name}
                        </Link>
                        .
                    </p>
                    <p className="text-xs text-muted-foreground">
                        Mail to x@{self.domain_name} is delivered to x@{primary.domain_name}. Mailboxes and catch-all are managed on {primary.domain_name};
                        mailboxes can&apos;t be added here while it is an alias.
                    </p>
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
                <Button variant="outline" size="sm" asChild>
                    <Link href={`/h-panel/domains/${primary.id}`}>
                        Open {primary.domain_name}
                        <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Link>
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirm(true)} disabled={busy}>
                    {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                    Remove alias
                </Button>
            </div>
            <RemoveAliasDialog alias={confirm ? self.domain_name : null} primary={primary.domain_name} onCancel={() => setConfirm(false)} onConfirm={() => void remove()} />
        </div>
    )
}

/**
 * On a primary domain's page: the domains routed to it, "Add alias" from the domains the API offers, and remove with
 * confirmation. Hidden on an alias domain (the banner is shown instead) and on an older API.
 */
export function DomainAliasesCard({
    load,
    onState,
    onRetry,
    inOrganization,
}: {
    load: AliasesLoad
    onState: (data: DomainAliasesState) => void
    onRetry: () => void
    /** The domain is in an organization: aliases must be in the same one (said only then). */
    inOrganization: boolean
}) {
    const { toast } = useToast()
    const [pick, setPick] = React.useState("")
    const [adding, setAdding] = React.useState(false)
    const [removing, setRemoving] = React.useState<string | null>(null)
    const [confirm, setConfirm] = React.useState<{ id: string; name: string } | null>(null)

    if (load.kind === "unsupported") return null
    if (load.kind === "ready" && load.data.alias_of) return null

    const description = "Other domains of yours that receive mail for this one: anything@alias is delivered as anything@this domain."
    if (load.kind !== "ready") {
        return (
            <Section title={TITLE} description={description}>
                {load.kind === "error" ? (
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-muted-foreground">{load.message}</p>
                        <Button variant="outline" size="sm" onClick={onRetry}>
                            Try again
                        </Button>
                    </div>
                ) : (
                    <Skeleton className="h-16 w-full" />
                )}
            </Section>
        )
    }

    const data = load.data
    const primary = data.domain.domain_name
    const verified = data.domain.status === DOMAIN_STATUS.VERIFIED
    const candidate = data.candidates.find((c) => c.id === pick)

    const add = async () => {
        if (!candidate) return
        setAdding(true)
        try {
            const next = await API.adminAddDomainAlias(data.domain.id, candidate.id)
            onState(next)
            setPick("")
            toast({ title: "Alias added", description: `Mail to …@${candidate.domain_name} is now delivered to …@${primary}.` })
        } catch (error) {
            // the API's refusal (not verified, different organization, has mailboxes, chains…) is shown as is
            toast({ variant: "destructive", title: `Can't add ${candidate.domain_name}`, description: apiErrorMessage(error, "Could not add the alias") })
        } finally {
            setAdding(false)
        }
    }

    const remove = async (alias: { id: string; name: string }) => {
        setConfirm(null)
        setRemoving(alias.id)
        try {
            onState(await API.adminRemoveDomainAlias(data.domain.id, alias.id))
            toast({ title: "Alias removed", description: `Mail to …@${alias.name} is no longer delivered to ${primary}.` })
        } catch (error) {
            toast({ variant: "destructive", title: TITLE, description: apiErrorMessage(error, "Could not remove the alias") })
            onRetry()
        } finally {
            setRemoving(null)
        }
    }

    return (
        <Section
            title={TITLE}
            description={
                <>
                    Mail to x@alias is delivered to x@{primary}: to its mailbox, group or catch-all, exactly as if it had been sent to {primary}.
                </>
            }
            flush
        >
            {data.aliases.length > 0 ? (
                <ul className="divide-y divide-border/70">
                    {data.aliases.map((alias) => (
                        <li key={alias.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Link href={`/h-panel/domains/${alias.id}`} className="break-all text-sm font-medium hover:underline">
                                        {alias.domain_name}
                                    </Link>
                                    <DomainStatusPill status={alias.status} />
                                </div>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    x@{alias.domain_name} → x@{primary}
                                    {alias.created_at && <> · added {moment(alias.created_at).fromNow()}</>}
                                    {alias.status !== DOMAIN_STATUS.VERIFIED && <> · not delivered while it isn&apos;t verified</>}
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="self-start text-red-600 hover:text-red-700 sm:self-auto"
                                disabled={removing === alias.id}
                                onClick={() => setConfirm({ id: alias.id, name: alias.domain_name })}
                            >
                                {removing === alias.id ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Trash2 className="mr-1.5 h-3.5 w-3.5" />}
                                Remove
                            </Button>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="px-5 py-4 text-sm text-muted-foreground">No alias domains yet.</p>
            )}

            <div className="space-y-3 border-t border-border/70 p-5">
                {!verified ? (
                    <p className="text-xs text-muted-foreground">Verify {primary} first: both domains of an alias must be verified.</p>
                ) : data.candidates.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                        No domain can become an alias right now. An alias must be another verified domain of yours
                        {inOrganization ? ", in the same organization," : ""} that has no mailboxes or groups of its own and isn&apos;t an alias or
                        primary already.
                    </p>
                ) : (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Select value={pick || undefined} onValueChange={setPick} disabled={adding}>
                            <SelectTrigger className="sm:w-72" aria-label="Domain to add as an alias">
                                <SelectValue placeholder="Choose a domain" />
                            </SelectTrigger>
                            <SelectContent>
                                {data.candidates.map((c) => (
                                    <SelectItem key={c.id} value={c.id}>
                                        {c.domain_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Button size="sm" onClick={() => void add()} disabled={!candidate || adding}>
                            {adding ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-1.5 h-3.5 w-3.5" />}
                            Add alias
                        </Button>
                    </div>
                )}
                <p className="text-xs text-muted-foreground">
                    Sending from alias addresses isn&apos;t supported yet: replies go out from the {primary} address.
                </p>
            </div>

            <RemoveAliasDialog
                alias={confirm?.name ?? null}
                primary={primary}
                onCancel={() => setConfirm(null)}
                onConfirm={() => confirm && void remove(confirm)}
            />
        </Section>
    )
}
