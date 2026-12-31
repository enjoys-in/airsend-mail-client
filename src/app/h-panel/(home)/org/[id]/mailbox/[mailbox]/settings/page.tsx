"use client"

import * as React from "react"
import { useParams } from "next/navigation"
import { Loader2 } from "lucide-react"
import { API } from "@/lib/api/handler"
import type { AccountSettings } from "@/lib/types/account-settings.interface"
import { EmptyState, OrgPage, PageHeader, Panel } from "../../../../_components/kit"
import { LimitsSection, type OrgMailboxLimits } from "../../../../_components/settings/limits-section"
import { SettingsForm } from "../../../../_components/settings/settings-form"
import { EncryptionKeySection } from "../../../../_components/settings/encryption-key-section"

type MemberRow = { email: string; name?: string | null }

/**
 * One organization mailbox's settings (h-panel/org/<org>/mailbox/<address>/settings): its limits, then everything the
 * owner can't change themselves (IMAP/SMTP, privacy, calendar, email settings...). Only a mailbox of this organization
 * opens here.
 */
export default function MailboxSettingsPage() {
    const params = useParams<{ id: string; mailbox: string }>()
    const orgId = String(params.id ?? "")
    const mailbox = decodeURIComponent(String(params.mailbox ?? "")).trim().toLowerCase()

    const [state, setState] = React.useState<"loading" | "ready" | "not-member" | "error">("loading")
    const [member, setMember] = React.useState<MemberRow | null>(null)
    const [settings, setSettings] = React.useState<Partial<AccountSettings> | null>(null)
    const [message, setMessage] = React.useState("")

    React.useEffect(() => {
        let alive = true
        setState("loading")
        ;(async () => {
            try {
                // A mailbox of this organization only (the members API lists only mailboxes on its domains)
                const { data: m } = await API.getOrgMembers(orgId)
                const rows: MemberRow[] = Array.isArray(m?.result) ? m.result : []
                const row = rows.find((r) => String(r.email).toLowerCase() === mailbox)
                if (!alive) return
                if (!row) return setState("not-member")
                setMember(row)
                const { data } = await API.handleGetAccountSettings(mailbox)
                if (!alive) return
                if (!data?.success || !data.result) throw new Error(data?.message || "Could not load the settings")
                setSettings(data.result)
                setState("ready")
            } catch (error: any) {
                if (!alive) return
                setMessage(error?.response?.data?.message || error?.message || "Could not load the settings")
                setState("error")
            }
        })()
        return () => {
            alive = false
        }
    }, [orgId, mailbox])

    return (
        <OrgPage>
            <PageHeader
                back={{ href: "/h-panel/org/members", label: "Members" }}
                title={member?.name && member.name !== mailbox ? `${member.name} · settings` : "Mailbox settings"}
                description={`${mailbox}: what its owner may do, and the settings only you can change.`}
            />
            {state === "loading" ? (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
            ) : state === "not-member" ? (
                <Panel>
                    <EmptyState title="Not a mailbox of this organization" description={`${mailbox} is not on one of this organization's domains.`} />
                </Panel>
            ) : state === "error" ? (
                <Panel>
                    <EmptyState title="Could not load the settings" description={message} />
                </Panel>
            ) : (
                <div className="space-y-5">
                    <LimitsSection account={mailbox} initial={(settings as { org_limits?: Partial<OrgMailboxLimits> | null }).org_limits} />
                    <SettingsForm key={mailbox} account={mailbox} initialData={settings as AccountSettings} />
                    <EncryptionKeySection account={mailbox} />
                </div>
            )}
        </OrgPage>
    )
}
