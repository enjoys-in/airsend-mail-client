"use client"

import { memo } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SettingToggleRow, SettingsSection } from "../shared"
import type { EmailSettings as EmailSettingsType } from "@/lib/types/get-user-settings-response"
import { ShieldAlert, Layers, Sliders } from "lucide-react"
import { Badge } from "@/components/ui/badge"

/** Saved, but the mail server does not apply it yet: shown switched off and locked. */
const notYet = <Badge variant="secondary" className="text-[10px]">Soon</Badge>

interface MessageTogglesProps {
    local: EmailSettingsType | undefined
    onChange: <K extends keyof EmailSettingsType>(key: K, value: EmailSettingsType[K]) => void
}

/**
 * Message behaviors: threading, link verification, auto-delete, monthly & threshold quotas.
 */
function MessageToggles({ local, onChange }: MessageTogglesProps) {
    return (
        <div className="space-y-6">
            <SettingsSection
                title="Message Handling & Threading"
                description="Manage conversation threading, drafts, and trash organization"
                icon={<Layers className="size-4" />}
            >
                <SettingToggleRow
                    label="Conversation grouping (threading)"
                    description="Group related emails with the same subject into unified threads"
                    tooltip="Group related messages into threaded conversations"
                    // The server always lists mail by conversation
                    checked
                    disabled
                    onCheckedChange={() => { }}
                    badge={<Badge variant="secondary" className="text-[10px]">Always on</Badge>}
                />
                <SettingToggleRow
                    label="Keep messages in Sent & Drafts"
                    description="Retain copies of outgoing messages and unfinished drafts"
                    tooltip="Retain a copy of sent and draft messages"
                    checked={local?.keepMessages ?? false}
                    onCheckedChange={(v) => onChange("keepMessages", v)}
                />
                <SettingToggleRow
                    label="Exclude Spam/Trash from 'All Mail'"
                    description="Hide filtered spam and trashed emails from general search"
                    tooltip="Hide spam and trash messages from the all-mail view"
                    checked={false}
                    disabled
                    onCheckedChange={() => { }}
                    badge={notYet}
                />
                <SettingToggleRow
                    label="Sticky labels"
                    description="Keep custom labels attached even when messages are moved across folders"
                    tooltip="Keep applied labels even when messages are moved"
                    checked={false}
                    disabled
                    onCheckedChange={() => { }}
                    badge={notYet}
                />
            </SettingsSection>

            <SettingsSection
                title="Safety & Intelligent Actions"
                description="Link safeguards and automated spam cleanup"
                icon={<ShieldAlert className="size-4" />}
            >
                <SettingToggleRow
                    label="Confirm external link URLs"
                    description="Ask before opening a web link from a message"
                    tooltip="Show a confirmation dialog before opening external links"
                    checked={local?.confirmLinks ?? false}
                    onCheckedChange={(v) => onChange("confirmLinks", v)}
                />
                <SettingToggleRow
                    label="Auto-delete unwanted messages"
                    description="Permanently delete spam older than 30 days"
                    tooltip="Checked hourly by the mail server; deleted spam cannot be recovered"
                    checked={local?.autoDeleteUnwanted ?? false}
                    onCheckedChange={(v) => onChange("autoDeleteUnwanted", v)}
                />
            </SettingsSection>

            <SettingsSection
                title="Sending Quotas & Rate Limits"
                description="Monthly sending limits and alert thresholds (managed from h-panel or system defaults)"
                icon={<Sliders className="size-4" />}
                badge={
                    <Badge variant="secondary" className="text-[10px]">
                        Admin / Default
                    </Badge>
                }
            >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="p-3.5 rounded-xl border border-border/70 bg-muted/25 space-y-2">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="monthly_limit" className="text-xs sm:text-sm font-medium">
                                Monthly Sending Limit
                            </Label>
                            <Badge variant="outline" className="text-[10px] font-mono">
                                Messages / mo
                            </Badge>
                        </div>
                        <Input
                            id="monthly_limit"
                            type="number"
                            readOnly
                            disabled
                            className="h-9 text-xs sm:text-sm bg-muted/50 cursor-not-allowed"
                            value={local?.monthly_limit ?? 1000}
                        />
                        <p className="text-[11px] text-muted-foreground">
                            Max messages permitted in a 30-day billing period. Configured via h-panel or default.
                        </p>
                    </div>

                    <div className="p-3.5 rounded-xl border border-border/70 bg-muted/25 space-y-2">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="thresold_limit" className="text-xs sm:text-sm font-medium">
                                Threshold Alert Cap
                            </Label>
                            <Badge variant="outline" className="text-[10px] font-mono">
                                Alert Cap
                            </Badge>
                        </div>
                        <Input
                            id="thresold_limit"
                            type="number"
                            readOnly
                            disabled
                            className="h-9 text-xs sm:text-sm bg-muted/50 cursor-not-allowed"
                            value={local?.thresold_limit ?? 500}
                        />
                        <p className="text-[11px] text-muted-foreground">
                            Notification triggered when quota reaches this threshold. Users cannot increase this limit.
                        </p>
                    </div>
                </div>
            </SettingsSection>
        </div>
    )
}

export default memo(MessageToggles)
