import type { Tone } from "@/components/h-panel/kit"

export type ShareRole = "read" | "manage" | "send_as"
export type ScopeType = "mailbox" | "folders"

export interface DomainItem {
    id: string | number
    domain_name: string
    /** The organization the domain is in; the Org section shows only domains that have one. */
    org_id?: string | null
}

/** "all" or a domain id: which domain's mailboxes are listed. */
export const ALL_DOMAINS = "all"

/** The domain part of an address, lower-cased. */
export const domainOf = (email: string) => (email.split("@")[1] ?? "").toLowerCase()

export interface SharedMailboxItem {
    email: string
    name: string
    member_count?: number
    pending_invites?: number
}

export interface DomainAccountItem {
    email: string
    name?: string
}

export interface MailboxShareItem {
    id: string | number
    member_name?: string
    member_email: string
    external_email?: string | null
    account_origin?: string
    scope_type: ScopeType
    folder_ids?: number[] | null
    role: ShareRole
}

export interface MailboxInvitationItem {
    id: string | number
    invitee_email: string
    role: ShareRole
    scope_type: ScopeType
    accept_url?: string | null
}

export interface MailboxFolderItem {
    id: string | number
    title?: string
    path?: string
}

export const ROLE_LABELS: Record<ShareRole, string> = {
    read: "Read Only",
    manage: "Read & Manage",
    send_as: "Send As",
}

export const ROLE_TONE: Record<ShareRole, Tone> = {
    read: "neutral",
    manage: "blue",
    send_as: "green",
}
