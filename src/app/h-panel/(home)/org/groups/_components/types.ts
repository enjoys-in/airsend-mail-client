export type GroupKind = "static" | "dynamic"
export type DynamicSource = "org" | "domain"
export type AllowSenders = "anyone" | "organization" | "members"

/** GET /admin/groups row. */
export interface Group {
    id: string
    address: string
    name: string
    description: string | null
    kind: GroupKind
    dynamic_source: DynamicSource | null
    org_id: number | null
    org_name: string | null
    source_domain_id: string | null
    domain_id: string
    domain_name: string
    members: string[]
    members_count: number
    allow_senders: AllowSenders
    reply_to_group: boolean
    enabled: boolean
    created_at: string
    updated_at: string
}

export interface GroupMember {
    email: string
    name: string | null
}

/** GET /admin/groups/:id: the group and who it reaches now (dynamic groups resolved). */
export type GroupDetail = Group & { members_resolved: GroupMember[] }

/** A tenant domain (GET /admin/domains). */
export interface DomainOption {
    id: string
    domain_name: string
    status?: string
}

/** A tenant mailbox (GET /admin/users). */
export interface MailboxOption {
    email: string
    name: string | null
}

/** A tenant organization (GET /admin/organizations). */
export interface OrgOption {
    id: string
    name: string
}

export const LOCAL_PART = /^[a-z0-9._-]{1,64}$/i

export const SENDERS: Record<AllowSenders, { label: string; hint: string }> = {
    anyone: { label: "Anyone", hint: "Anyone can send to the group, including people outside your organization." },
    organization: { label: "People in your organization", hint: "Only mailboxes on your domains can send to the group." },
    members: { label: "Members only", hint: "Only the group's own members can send to it." },
}

/** "Static", "Dynamic: organization Acme", "Dynamic: domain acme.com". */
export function kindLabel(group: Pick<Group, "kind" | "dynamic_source" | "org_name" | "org_id" | "source_domain_id" | "domain_name">, domains: DomainOption[]): string {
    if (group.kind === "static") return "Static"
    if (group.dynamic_source === "org") return `Dynamic: organization ${group.org_name ?? group.org_id ?? ""}`.trim()
    const domain = domains.find((d) => String(d.id) === String(group.source_domain_id))?.domain_name ?? group.domain_name
    return `Dynamic: domain ${domain}`
}

export function errorMessage(error: unknown, fallback: string): string {
    const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
    return message || (error instanceof Error ? error.message : fallback)
}

/** The `result` of an API envelope as a list (some endpoints answer with the bare list). */
export function resultList<T>(data: unknown): T[] {
    const value = (data as { result?: unknown })?.result ?? data
    return Array.isArray(value) ? (value as T[]) : []
}
