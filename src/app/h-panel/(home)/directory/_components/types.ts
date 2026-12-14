import type { Tone } from "@/components/h-panel/kit"

export const APPS = ["mail", "calendar", "files", "tasks", "workspace", "meet"] as const
export type AppName = (typeof APPS)[number]

export const APP_META: Record<AppName, { label: string; description: string }> = {
    mail: { label: "Mail", description: "Webmail, folders, identities, and shared mailboxes" },
    calendar: { label: "Calendar", description: "Events, scheduling, and availability sharing" },
    files: { label: "Files", description: "Cloud drive storage and file sharing" },
    tasks: { label: "Tasks", description: "Personal and team task boards" },
    workspace: { label: "Workspace", description: "Team messaging, channels, and presence" },
    meet: { label: "Meet", description: "Audio/video calls and meeting rooms" },
}

export interface DirectoryAppGrant {
    role?: string
    enabled?: boolean
    org_enabled?: boolean
}

export interface DirectorySecurityPolicy {
    change_on_first_login?: boolean
    passkey_enabled?: boolean
    mfa_enforced?: boolean
    totp_enabled?: boolean
}

export interface DirectoryUser {
    id: string
    name?: string
    email: string
    external_email?: string | null
    account_origin?: string
    org_id?: string | number | null
    org_name?: string | null
    domain_name?: string | null
    shared_mailbox_count?: number
    apps?: Partial<Record<AppName, DirectoryAppGrant>>
    security_policy?: DirectorySecurityPolicy
}

export interface OrgSummary {
    id: string | number
    name: string
}

export const ORIGIN_LABEL: Record<string, string> = {
    internal: "Internal",
    external: "External",
    guest: "Guest",
}

export const ORIGIN_TONE: Record<string, Tone> = {
    internal: "blue",
    external: "amber",
    guest: "violet",
}
