"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Building2, Globe, Loader2, Search, UserPlus, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { EmptyState, FormActions, Initials, Panel, Section, SplitForm } from "@/components/h-panel/kit"
import { useDebounce } from "@/hooks/use-debounce"
import { API, type GroupBody } from "@/lib/api/handler"
import { cn } from "@/lib/utils"
import { useGroupOptions } from "./use-group-options"
import {
    LOCAL_PART,
    SENDERS,
    errorMessage,
    type AllowSenders,
    type DynamicSource,
    type Group,
    type GroupDetail,
    type GroupKind,
    type GroupMember,
} from "./types"

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The contract's org_id is a number; a non-numeric organization id is sent as is. */
const toOrgId = (id: string): number | string => (/^\d+$/.test(id) ? Number(id) : id)

type Errors = Partial<Record<"name" | "local_part" | "domain" | "members" | "source", string>>

/**
 * Create or edit a distribution group. Static: pick the mailboxes. Dynamic: everyone in an organization or a domain,
 * worked out when mail arrives (the preview shows who that is now). Edit shows who the saved group reaches.
 */
export function GroupForm({ group, onSaved }: { group?: GroupDetail; onSaved?: (group: Group) => void }) {
    const editing = !!group
    const router = useRouter()
    const { toast } = useToast()
    const options = useGroupOptions()

    const [name, setName] = React.useState(group?.name ?? "")
    const [localPart, setLocalPart] = React.useState("")
    const [domainId, setDomainId] = React.useState(group?.domain_id ?? "")
    const [description, setDescription] = React.useState(group?.description ?? "")
    const [kind, setKind] = React.useState<GroupKind>(group?.kind ?? "static")
    const [members, setMembers] = React.useState<Set<string>>(() => new Set((group?.members ?? []).map((m) => m.toLowerCase())))
    const [source, setSource] = React.useState<DynamicSource>(group?.dynamic_source ?? "org")
    const [orgId, setOrgId] = React.useState(group?.org_id != null ? String(group.org_id) : "")
    // Follows the group's domain until it is picked by hand
    const [sourceDomainId, setSourceDomainId] = React.useState(group?.source_domain_id ?? "")
    const [allowSenders, setAllowSenders] = React.useState<AllowSenders>(group?.allow_senders ?? "organization")
    const [replyToGroup, setReplyToGroup] = React.useState(group?.reply_to_group ?? false)
    const [enabled, setEnabled] = React.useState(group?.enabled ?? true)
    const [errors, setErrors] = React.useState<Errors>({})
    const [serverError, setServerError] = React.useState<string | null>(null)
    const [saving, setSaving] = React.useState(false)

    // Defaults once the options are in: the first domain and organization
    React.useEffect(() => {
        if (!domainId && options.domains[0]) setDomainId(options.domains[0].id)
    }, [options.domains, domainId])
    React.useEffect(() => {
        if (!orgId && options.orgs[0]) setOrgId(options.orgs[0].id)
    }, [options.orgs, orgId])
    const effectiveSourceDomain = sourceDomainId || domainId

    const domainName = options.domains.find((d) => d.id === domainId)?.domain_name ?? group?.domain_name ?? ""
    const address = editing ? group.address : localPart && domainName ? `${localPart.toLowerCase()}@${domainName}` : ""

    // Live preview of a dynamic group
    const previewKey = kind === "dynamic" ? (source === "org" ? `org:${orgId}` : `domain:${effectiveSourceDomain}`) : ""
    const debouncedKey = useDebounce(previewKey, 400)
    const [preview, setPreview] = React.useState<{ key: string; members: GroupMember[]; error?: string } | null>(null)
    React.useEffect(() => {
        if (!debouncedKey || debouncedKey.endsWith(":")) return
        let alive = true
        const cut = debouncedKey.indexOf(":")
        const src = debouncedKey.slice(0, cut) as DynamicSource
        const id = debouncedKey.slice(cut + 1)
        API.adminPreviewGroup(
            src === "org" ? { kind: "dynamic", dynamic_source: "org", org_id: toOrgId(id) } : { kind: "dynamic", dynamic_source: "domain", domain_id: id },
        )
            .then(({ data }) => {
                const list = (data as { result?: { members?: GroupMember[] } })?.result?.members
                if (alive) setPreview({ key: debouncedKey, members: Array.isArray(list) ? list : [] })
            })
            .catch((err) => alive && setPreview({ key: debouncedKey, members: [], error: errorMessage(err, "Could not load the preview.") }))
        return () => {
            alive = false
        }
    }, [debouncedKey])
    const previewReady = kind === "dynamic" && !previewKey.endsWith(":")
    const previewLoading = previewReady && preview?.key !== previewKey
    const previewMembers = !previewReady ? [] : preview?.key === previewKey || previewLoading ? preview?.members ?? [] : []

    const memberCount = kind === "static" ? members.size : previewLoading ? null : previewMembers.length

    const validate = (): Errors => {
        const next: Errors = {}
        if (!name.trim()) next.name = "Give the group a name."
        if (!editing) {
            if (!LOCAL_PART.test(localPart.trim())) next.local_part = "Use letters, numbers, dots, dashes or underscores (up to 64)."
            if (!domainId) next.domain = "Pick a domain."
        }
        if (kind === "static" && members.size === 0) next.members = "Pick at least one member."
        if (kind === "dynamic" && source === "org" && !orgId) next.source = "Pick an organization."
        if (kind === "dynamic" && source === "domain" && !effectiveSourceDomain) next.source = "Pick a domain."
        return next
    }

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        const found = validate()
        setErrors(found)
        setServerError(null)
        if (Object.keys(found).length) return

        const body: GroupBody = {
            name: name.trim(),
            description: description.trim() || null,
            kind,
            allow_senders: allowSenders,
            reply_to_group: replyToGroup,
        }
        if (kind === "static") {
            body.members = [...members]
            if (editing) Object.assign(body, { dynamic_source: null, org_id: null, source_domain_id: null })
        } else if (source === "org") {
            Object.assign(body, { dynamic_source: "org", org_id: toOrgId(orgId) }, editing ? { source_domain_id: null } : {})
        } else {
            Object.assign(body, { dynamic_source: "domain", source_domain_id: effectiveSourceDomain }, editing ? { org_id: null } : {})
        }

        setSaving(true)
        try {
            if (editing) {
                body.enabled = enabled
                const { data } = await API.adminUpdateGroup(group.id, body)
                toast({ title: "Group saved", description: group.address })
                const saved = (data as { result?: Group })?.result
                if (saved) onSaved?.(saved)
            } else {
                const { data } = await API.adminCreateGroup({ ...body, local_part: localPart.trim().toLowerCase(), domain_id: domainId })
                const saved = (data as { result?: Group })?.result
                toast({ title: "Group created", description: saved?.address ?? address })
                router.push(saved?.id ? `/h-panel/org/groups/${saved.id}` : "/h-panel/org/groups")
            }
        } catch (err) {
            setServerError(errorMessage(err, "Could not save the group."))
        } finally {
            setSaving(false)
        }
    }

    return (
        <form onSubmit={submit} noValidate>
            <SplitForm
                aside={
                    <>
                        <Panel className="space-y-3 p-5">
                            <h2 className="text-sm font-medium">How it works</h2>
                            <p className="break-all text-sm font-medium">{address || "name@yourdomain.com"}</p>
                            <p className="text-sm text-muted-foreground">
                                Mail sent to this address goes to each member&apos;s own mailbox. They see the group address in To:, never the other members.
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {memberCount === null ? "Counting members…" : `${memberCount} ${memberCount === 1 ? "member gets" : "members get"} a copy${kind === "dynamic" ? " right now" : ""}.`}
                            </p>
                            {serverError && <p className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-400">{serverError}</p>}
                            <FormActions>
                                <Button type="submit" size="sm" disabled={saving}>
                                    {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                                    {editing ? "Save changes" : "Create group"}
                                </Button>
                                <Button type="button" size="sm" variant="ghost" asChild>
                                    <Link href="/h-panel/org/groups">Cancel</Link>
                                </Button>
                            </FormActions>
                        </Panel>
                        {editing && <CurrentMembers members={group.members_resolved ?? []} />}
                    </>
                }
            >
                <Section title="Group" description="The name and address people send to.">
                    <div className="space-y-4">
                        <Field label="Name" htmlFor="group-name" error={errors.name}>
                            <Input id="group-name" value={name} placeholder="Team" onChange={(e) => setName(e.target.value)} />
                        </Field>

                        <Field label="Address" htmlFor="group-local" error={errors.local_part || errors.domain}>
                            {editing ? (
                                <div className="flex h-9 items-center rounded-md border border-border/70 bg-muted/40 px-3 text-sm text-muted-foreground">
                                    {group.address}
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <Input
                                        id="group-local"
                                        value={localPart}
                                        placeholder="team"
                                        autoComplete="off"
                                        className="min-w-0 flex-1"
                                        onChange={(e) => setLocalPart(e.target.value.replace(/\s/g, ""))}
                                    />
                                    <span className="text-sm text-muted-foreground">@</span>
                                    <Select value={domainId} onValueChange={setDomainId} disabled={options.loading && !options.domains.length}>
                                        <SelectTrigger className="w-52">
                                            <SelectValue placeholder={options.loading ? "Loading…" : "Pick a domain"} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {options.domains.map((d) => (
                                                <SelectItem key={d.id} value={d.id}>{d.domain_name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                            {editing && <p className="text-xs text-muted-foreground">The address can&apos;t be changed. Create a new group for a different one.</p>}
                            {!editing && !options.loading && options.domains.length === 0 && (
                                <p className="text-xs text-amber-600 dark:text-amber-400">
                                    Groups live on domains in an organization, and none of your domains is in one yet. Add a domain to an organization first.
                                </p>
                            )}
                            {!editing && options.domains.length > 0 && (
                                <p className="text-xs text-muted-foreground">Only domains in an organization are listed; members are mailboxes in an organization.</p>
                            )}
                        </Field>

                        <Field label="Description" htmlFor="group-description" optional>
                            <Textarea id="group-description" rows={2} value={description} placeholder="What the group is for" onChange={(e) => setDescription(e.target.value)} />
                        </Field>
                    </div>
                </Section>

                <Section title="Members" description="Who gets a copy of the mail.">
                    <div className="space-y-4">
                        <RadioGroup value={kind} onValueChange={(v) => setKind(v as GroupKind)} className="grid gap-2 sm:grid-cols-2">
                            <KindOption value="static" current={kind} icon={Users} title="Static" hint="You pick the members." />
                            <KindOption value="dynamic" current={kind} icon={Building2} title="Dynamic" hint="Everyone in an organization or a domain, kept up to date." />
                        </RadioGroup>

                        {kind === "static" ? (
                            <MemberPicker
                                mailboxes={options.mailboxes}
                                initial={group?.members_resolved ?? []}
                                selected={members}
                                onChange={setMembers}
                                loading={options.loading}
                                error={errors.members}
                            />
                        ) : (
                            <div className="space-y-4">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Field label="Include everyone in" htmlFor="group-source">
                                        <Select value={source} onValueChange={(v) => setSource(v as DynamicSource)}>
                                            <SelectTrigger id="group-source">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="org">An organization</SelectItem>
                                                <SelectItem value="domain">A domain</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </Field>
                                    {source === "org" ? (
                                        <Field label="Organization" htmlFor="group-org" error={errors.source}>
                                            <Select value={orgId} onValueChange={setOrgId}>
                                                <SelectTrigger id="group-org">
                                                    <SelectValue placeholder={options.loading ? "Loading…" : options.orgs.length ? "Pick an organization" : "No organizations yet"} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {options.orgs.map((o) => (
                                                        <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </Field>
                                    ) : (
                                        <Field label="Domain" htmlFor="group-source-domain" error={errors.source}>
                                            <Select value={effectiveSourceDomain} onValueChange={setSourceDomainId}>
                                                <SelectTrigger id="group-source-domain">
                                                    <SelectValue placeholder="Pick a domain" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {options.domains.map((d) => (
                                                        <SelectItem key={d.id} value={d.id}>{d.domain_name}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </Field>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Members are worked out each time mail arrives, so new mailboxes are included and removed ones drop out.
                                </p>
                                <MemberList
                                    title={source === "org" ? "Who's in the organization now" : "Who's on the domain now"}
                                    members={previewMembers}
                                    loading={previewLoading}
                                    error={preview?.key === previewKey ? preview?.error : undefined}
                                    empty={source === "org" ? "No mailboxes in this organization yet." : "No mailboxes on this domain yet."}
                                />
                            </div>
                        )}
                    </div>
                </Section>

                <Section title="Delivery" description="Who can send to the group and where replies go.">
                    <div className="space-y-5">
                        <Field label="Who can send" htmlFor="group-senders">
                            <Select value={allowSenders} onValueChange={(v) => setAllowSenders(v as AllowSenders)}>
                                <SelectTrigger id="group-senders" className="sm:w-72">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {(Object.keys(SENDERS) as AllowSenders[]).map((key) => (
                                        <SelectItem key={key} value={key}>{SENDERS[key].label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">{SENDERS[allowSenders].hint}</p>
                        </Field>

                        <ToggleRow
                            id="group-reply"
                            label="Replies go to the group"
                            hint="Members' copies get Reply-To set to the group address, so replies reach everyone in the group."
                            checked={replyToGroup}
                            onChange={setReplyToGroup}
                        />
                        {editing && (
                            <ToggleRow
                                id="group-enabled"
                                label="Turned on"
                                hint="When off, mail sent to the group isn't delivered to anyone."
                                checked={enabled}
                                onChange={setEnabled}
                            />
                        )}
                    </div>
                </Section>
            </SplitForm>
        </form>
    )
}

function Field({
    label,
    htmlFor,
    error,
    optional,
    children,
}: {
    label: string
    htmlFor: string
    error?: string
    optional?: boolean
    children: React.ReactNode
}) {
    return (
        <div className="space-y-1.5">
            <Label htmlFor={htmlFor} className="text-sm">
                {label}
                {optional && <span className="ml-1 font-normal text-muted-foreground">(optional)</span>}
            </Label>
            {children}
            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>
    )
}

function ToggleRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5">
                <Label htmlFor={id} className="text-sm">{label}</Label>
                <p className="text-xs text-muted-foreground">{hint}</p>
            </div>
            <Switch id={id} checked={checked} onCheckedChange={onChange} />
        </div>
    )
}

function KindOption({
    value,
    current,
    icon: Icon,
    title,
    hint,
}: {
    value: GroupKind
    current: GroupKind
    icon: typeof Users
    title: string
    hint: string
}) {
    return (
        <Label
            htmlFor={`group-kind-${value}`}
            className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal transition-colors",
                current === value ? "border-primary bg-primary/5" : "border-border/70 hover:bg-muted/40",
            )}
        >
            <RadioGroupItem id={`group-kind-${value}`} value={value} className="mt-0.5" />
            <div className="space-y-0.5">
                <span className="flex items-center gap-1.5 text-sm font-medium">
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                    {title}
                </span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
            </div>
        </Label>
    )
}

/** Searchable checkbox list of the tenant's mailboxes, plus any saved member not among them. */
function MemberPicker({
    mailboxes,
    initial,
    selected,
    onChange,
    loading,
    error,
}: {
    mailboxes: { email: string; name: string | null }[]
    initial: GroupMember[]
    selected: Set<string>
    onChange: (next: Set<string>) => void
    loading: boolean
    error?: string
}) {
    const [search, setSearch] = React.useState("")
    const [extra, setExtra] = React.useState("")
    const [added, setAdded] = React.useState<GroupMember[]>([])

    const all = React.useMemo(() => {
        const map = new Map<string, GroupMember>()
        for (const m of mailboxes) map.set(m.email.toLowerCase(), { email: m.email.toLowerCase(), name: m.name })
        for (const m of [...initial, ...added]) {
            const key = m.email.toLowerCase()
            if (!map.has(key)) map.set(key, { email: key, name: m.name })
        }
        // Saved members the lists don't know about
        for (const email of selected) if (!map.has(email)) map.set(email, { email, name: null })
        return [...map.values()].sort((a, b) => a.email.localeCompare(b.email))
    }, [mailboxes, initial, added, selected])

    const q = search.trim().toLowerCase()
    const shown = q ? all.filter((m) => m.email.includes(q) || (m.name ?? "").toLowerCase().includes(q)) : all
    const allShownSelected = shown.length > 0 && shown.every((m) => selected.has(m.email))

    const toggle = (email: string, on: boolean) => {
        const next = new Set(selected)
        if (on) next.add(email)
        else next.delete(email)
        onChange(next)
    }
    const toggleShown = () => {
        const next = new Set(selected)
        for (const m of shown) {
            if (allShownSelected) next.delete(m.email)
            else next.add(m.email)
        }
        onChange(next)
    }
    const addExtra = () => {
        const email = extra.trim().toLowerCase()
        if (!EMAIL.test(email)) return
        setAdded((list) => (list.some((m) => m.email === email) ? list : [...list, { email, name: null }]))
        toggle(email, true)
        setExtra("")
    }

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative min-w-0 flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Search mailboxes" className="h-9 pl-8 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="tabular-nums">{selected.size} selected</span>
                    {shown.length > 0 && (
                        <button type="button" className="font-medium text-foreground hover:underline" onClick={toggleShown}>
                            {allShownSelected ? "Clear shown" : "Select shown"}
                        </button>
                    )}
                </div>
            </div>

            <div className="max-h-72 overflow-auto rounded-lg border border-border/70">
                {loading && all.length === 0 ? (
                    <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading mailboxes…
                    </div>
                ) : shown.length === 0 ? (
                    <EmptyState className="py-8" title={all.length ? "No mailbox matches" : "No mailboxes yet"} description={all.length ? undefined : "Only mailboxes on domains in an organization can be members."} />
                ) : (
                    <ul className="divide-y divide-border/70">
                        {shown.map((m) => {
                            const id = `member-${m.email}`
                            return (
                                <li key={m.email}>
                                    <label htmlFor={id} className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/40">
                                        <Checkbox id={id} checked={selected.has(m.email)} onCheckedChange={(v) => toggle(m.email, v === true)} />
                                        <Initials text={m.name || m.email} className="h-7 w-7 text-[11px]" />
                                        <span className="min-w-0">
                                            <span className="block truncate text-sm">{m.name || m.email}</span>
                                            {m.name && <span className="block truncate text-xs text-muted-foreground">{m.email}</span>}
                                        </span>
                                    </label>
                                </li>
                            )
                        })}
                    </ul>
                )}
            </div>

            <div className="flex items-center gap-2">
                <Input
                    placeholder="Add a mailbox by address"
                    className="h-9 text-sm sm:max-w-xs"
                    value={extra}
                    onChange={(e) => setExtra(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            e.preventDefault()
                            addExtra()
                        }
                    }}
                />
                <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" disabled={!EMAIL.test(extra.trim())} onClick={addExtra}>
                    <UserPlus className="h-3.5 w-3.5" />
                    Add
                </Button>
            </div>
            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>
    )
}

/** A read-only list of who a group reaches. */
function MemberList({ title, members, loading, error, empty }: { title: string; members: GroupMember[]; loading?: boolean; error?: string; empty: string }) {
    return (
        <div className="rounded-lg border border-border/70">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 px-3 py-2">
                <span className="text-xs font-medium">{title}</span>
                <span className="text-xs tabular-nums text-muted-foreground">
                    {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : `${members.length} ${members.length === 1 ? "mailbox" : "mailboxes"}`}
                </span>
            </div>
            {error ? (
                <p className="px-3 py-4 text-sm text-red-600 dark:text-red-400">{error}</p>
            ) : !loading && members.length === 0 ? (
                <p className="px-3 py-4 text-sm text-muted-foreground">{empty}</p>
            ) : (
                <ul className={cn("max-h-64 divide-y divide-border/70 overflow-auto", loading && "opacity-60")}>
                    {members.map((m) => (
                        <li key={m.email} className="flex items-center gap-3 px-3 py-2">
                            <Initials text={m.name || m.email} className="h-7 w-7 text-[11px]" />
                            <span className="min-w-0">
                                <span className="block truncate text-sm">{m.name || m.email}</span>
                                {m.name && <span className="block truncate text-xs text-muted-foreground">{m.email}</span>}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

/** Edit page: who the saved group reaches now. */
function CurrentMembers({ members }: { members: GroupMember[] }) {
    return (
        <Panel className="p-5">
            <h2 className="mb-1 flex items-center gap-1.5 text-sm font-medium">
                <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                Gets the mail now
            </h2>
            <p className="mb-3 text-xs text-muted-foreground">Who the saved group delivers to. Save to update.</p>
            <MemberList title="Members" members={members} empty="Nobody yet." />
        </Panel>
    )
}
