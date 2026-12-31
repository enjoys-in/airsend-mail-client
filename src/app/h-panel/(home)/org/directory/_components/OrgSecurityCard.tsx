"use client"

import * as React from "react"
import { Loader2, ShieldCheck } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { Section } from "@/components/h-panel/kit"
import { useToast } from "@/components/ui/use-toast"
import { API } from "@/lib/api/handler"

interface OrgSecurity {
    require_mfa: boolean
    passkeys_allowed: boolean
}

/**
 * The organization's security rules for every one of its mailboxes, on top of each one's own (Users & Guests > a user):
 * two-factor required (set up at the next sign-in, can't be turned off) and passkeys allowed.
 */
export function OrgSecurityCard({ orgId, orgName }: { orgId: string; orgName?: string }) {
    const { toast } = useToast()
    const [policy, setPolicy] = React.useState<OrgSecurity | null>(null)
    const [saving, setSaving] = React.useState<keyof OrgSecurity | null>(null)

    React.useEffect(() => {
        if (!orgId) return
        let alive = true
        setPolicy(null)
        API.adminGetOrgSecurity(orgId)
            .then(({ data }) => alive && data?.success && setPolicy({ require_mfa: !!data.result?.require_mfa, passkeys_allowed: data.result?.passkeys_allowed !== false }))
            .catch(() => alive && setPolicy({ require_mfa: false, passkeys_allowed: true }))
        return () => {
            alive = false
        }
    }, [orgId])

    const change = async (key: keyof OrgSecurity, value: boolean) => {
        setSaving(key)
        try {
            const { data } = await API.adminUpdateOrgSecurity(orgId, { [key]: value })
            if (!data?.success) throw new Error(data?.message || "Could not update the security policy")
            setPolicy({ require_mfa: !!data.result?.require_mfa, passkeys_allowed: data.result?.passkeys_allowed !== false })
            toast({ title: "Security policy updated", description: orgName })
        } catch (error: any) {
            toast({ title: "Could not update the security policy", description: error?.response?.data?.message || error?.message, variant: "destructive" })
        } finally {
            setSaving(null)
        }
    }

    const row = (key: keyof OrgSecurity, label: string, description: string) => (
        <div className="flex items-start justify-between gap-4 py-3">
            <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">{description}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
                {saving === key && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                <Switch checked={!!policy?.[key]} disabled={!policy || saving !== null} onCheckedChange={(v) => void change(key, v)} aria-label={label} />
            </div>
        </div>
    )

    return (
        <Section
            title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Security policy</span>}
            description={`Rules for every mailbox of ${orgName || "this organization"}, on top of each user's own.`}
        >
            <div className="divide-y divide-border/60">
                {row("require_mfa", "Require two-factor authentication", "Everyone sets up an authenticator app at their next sign-in and can't turn it off.")}
                {row("passkeys_allowed", "Allow passkeys", "Off stops passkey sign-in for everyone in the organization.")}
            </div>
        </Section>
    )
}
