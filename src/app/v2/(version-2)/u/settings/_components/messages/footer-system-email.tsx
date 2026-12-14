"use client"

import { memo } from "react"
import Link from "next/link"
import { Check, MailCheck, Bot, Crown, ArrowUpRight } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { useAppSelector } from "@/store/hooks"
import { useFeatureAccess } from "@/hooks/use-feature-access"
import { SettingsSection, SettingToggleRow } from "../shared"
import type { EmailSettings } from "@/lib/types/get-user-settings-response"

interface FooterSystemEmailProps {
    local: EmailSettings | undefined
    footerText: string
    systemReply: string
    onFooterTextChange: (text: string) => void
    onSystemReplyChange: (text: string) => void
    onChange: <K extends keyof EmailSettings>(key: K, value: EmailSettings[K]) => void
}

/**
 * Email footer and automated system mailbox responses.
 */
function FooterSystemEmail({
    local,
    footerText,
    systemReply,
    onFooterTextChange,
    onSystemReplyChange,
    onChange,
}: FooterSystemEmailProps) {
    const currAccount = useAppSelector((s) => s.accounts?.currAccount)
    const { isUnderOrg: configUnderOrg } = useFeatureAccess()
    const planInfo = currAccount?.plan_info
    const isUnderOrg = planInfo ? planInfo.is_under_org : Boolean(currAccount?.hasOrgs || configUnderOrg)
    const footerLocked = !isUnderOrg && (planInfo ? planInfo.is_free_plan : true)
    const isFooterEnabled = isUnderOrg ? false : footerLocked ? true : (local?.email_footer?.footer_enabled ?? true)
    const isSystemEmail = local?.system_email?.is_system_email ?? false

    return (
        <SettingsSection
            title="Custom Footer & Automated System Replies"
            description="Append standard company disclaimers or setup auto-responses for service mailboxes"
            icon={<MailCheck className="size-4" />}
        >
            {/* Email Footer */}
            <div className="space-y-3 py-2">
                <SettingToggleRow
                    label="Airsend Mail footer"
                    description={
                        isUnderOrg
                            ? "Disabled by default for organization accounts."
                            : footerLocked
                                ? "Appends 'Sent with Airsend Mail' to outgoing messages. Paid plan required to remove."
                                : "Appends 'Sent with Airsend Mail' or your custom footer to outgoing emails"
                    }
                    tooltip="Append footer to outgoing emails"
                    checked={isFooterEnabled}
                    disabled={isUnderOrg || footerLocked}
                    badge={
                        isUnderOrg ? (
                            <Badge variant="secondary" className="text-[10px]">Disabled in Org</Badge>
                        ) : footerLocked ? (
                            <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-600 dark:text-amber-400">
                                <Crown className="size-2.5 mr-1" /> Paid Feature
                            </Badge>
                        ) : null
                    }
                    onCheckedChange={(checked) => {
                        if (isUnderOrg || footerLocked) return
                        onChange("email_footer", {
                            ...local?.email_footer,
                            footer_enabled: checked,
                        } as any)
                    }}
                    className="py-1 px-0 hover:bg-transparent"
                />
                {footerLocked && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs">
                        <span className="text-muted-foreground">
                            Upgrade to a paid plan to remove the &apos;Sent with Airsend Mail&apos; footer.
                        </span>
                        <Link href="/pricing" className="inline-flex items-center gap-1 font-medium text-primary hover:underline shrink-0">
                            Upgrade plan <ArrowUpRight className="size-3.5" />
                        </Link>
                    </div>
                )}
                {isFooterEnabled && !footerLocked && (
                    <div className="flex items-center gap-2 pt-1 pl-2 animate-in fade-in duration-150">
                        <div className="relative flex-1">
                            <Input
                                className="h-9 pr-10 text-xs sm:text-sm bg-background/80 border-border/80 rounded-xl"
                                value={footerText}
                                placeholder="Enter footer text (e.g. Sent with ❤️ by Airsend)"
                                onChange={(e) => onFooterTextChange(e.target.value)}
                            />
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                                if (!footerText.trim()) {
                                    return toast.error("Footer text cannot be empty")
                                }
                                onChange("email_footer", {
                                    ...local?.email_footer,
                                    footer_text: footerText,
                                } as any)
                                toast.success("Footer text updated")
                            }}
                            className="h-9 px-3 rounded-xl gap-1 shrink-0"
                        >
                            <Check className="size-3.5" />
                            <span>Apply</span>
                        </Button>
                    </div>
                )}
            </div>

            {/* System Email */}
            <div className="space-y-3 py-3 border-t border-border/40">
                <SettingToggleRow
                    label="Configure as automated service/system mailbox"
                    description="Marks this address as a no-reply system box and answers senders automatically"
                    tooltip="Mark this mailbox as a system email with an auto-reply message"
                    checked={isSystemEmail}
                    icon={<Bot className="size-4 text-primary" />}
                    onCheckedChange={(checked) =>
                        onChange("system_email", {
                            ...local?.system_email,
                            is_system_email: checked,
                        } as any)
                    }
                    className="py-1 px-0 hover:bg-transparent"
                />
                {isSystemEmail && (
                    <div className="flex items-center gap-2 pt-1 pl-2 animate-in fade-in duration-150">
                        <div className="relative flex-1">
                            <Input
                                className="h-9 pr-10 text-xs sm:text-sm bg-background/80 border-border/80 rounded-xl"
                                value={systemReply}
                                placeholder="Auto-reply message (e.g. This is an unattended mailbox)"
                                onChange={(e) => onSystemReplyChange(e.target.value)}
                            />
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                                if (!systemReply.trim()) {
                                    return toast.error("System reply text cannot be empty")
                                }
                                onChange("system_email", {
                                    ...local?.system_email,
                                    system_email_reply: systemReply,
                                } as any)
                                toast.success("System reply message updated")
                            }}
                            className="h-9 px-3 rounded-xl gap-1 shrink-0"
                        >
                            <Check className="size-3.5" />
                            <span>Apply</span>
                        </Button>
                    </div>
                )}
            </div>
        </SettingsSection>
    )
}

export default memo(FooterSystemEmail)
