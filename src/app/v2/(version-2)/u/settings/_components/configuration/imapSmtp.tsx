"use client"

import { memo, useEffect, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { useSettingsPersist } from "@/hooks/use-settings-persist"
import { useSharedMailboxLists } from "@/hooks/use-shared-mailbox-lists"
import { getActiveMailbox } from "@/lib/api/mailbox-context"
import type { SharedMailboxItem, SharedMailboxRole } from "@/store/mails"
import {
    SettingsPageHeader,
    SettingsSection,
    SettingToggleRow,
    SaveSettingsBar,
} from "../shared"
import { Server, Send, Radio, Users, FolderTree, Smartphone } from "lucide-react"
import { AppleProfileDownload, useAppleMailProfile } from "@/components/mail-apps/apple-profile"
import { Badge } from "@/components/ui/badge"
import { IMAP_SMTP_DEFAULTS as DEFAULTS, imapSmtpFromSettings, type ImapSmtpLocal } from "./imap-smtp-defaults"
import { activeSharedMailbox, sharedImapAccess, sharedImapUsername } from "./shared-imap-login"
import { CopyButton } from "../calendar/app-passwords"

/** The IMAP server mail apps connect to (as the docs and the SMTP row below name it). */
const IMAP_HOST = "mail.enjoys.in"

const ROLE_LABEL: Record<SharedMailboxRole, string> = {
    read: "Read",
    manage: "Manage",
    send_as: "Send As",
}

/** The tab's mailbox changes only from the mail sidebar, never while this page is open. */
const noSubscription = () => () => {}
const noMailbox = () => null

/** One value of a login, with a copy button when there is something to copy. */
function LoginField({ name, value, text }: { name: string; value?: string; text?: string }) {
    return (
        <div className="rounded-xl border bg-muted/30 px-3 py-2 min-w-0">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{name}</p>
            {value ? (
                <div className="flex items-center gap-1 min-w-0">
                    <code className="flex-1 truncate text-xs sm:text-sm" title={value}>{value}</code>
                    <CopyButton value={value} label={name.toLowerCase()} />
                </div>
            ) : (
                <p className="text-xs sm:text-sm py-1.5">{text}</p>
            )}
        </div>
    )
}

/** How to add a shared mailbox to a mail app: its IMAP login, and what the share lets the app do. */
function SharedMailboxLogin({ box, member, prominent }: { box: SharedMailboxItem; member: string; prominent?: boolean }) {
    const username = sharedImapUsername(box.owner_email, member)
    const access = sharedImapAccess(box.role, box.scope_type)
    return (
        <div className="space-y-3 py-3 first:pt-0 last:pb-0">
            {!prominent && (
                <div className="flex items-center gap-2 min-w-0">
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{box.name || box.owner_email}</p>
                        <p className="text-xs text-muted-foreground truncate">{box.owner_email}</p>
                    </div>
                    <Badge variant="outline" className="text-xs font-normal shrink-0">{ROLE_LABEL[box.role]}</Badge>
                </div>
            )}
            <div className="grid gap-2 sm:grid-cols-3">
                <LoginField name="Server" value={IMAP_HOST} />
                <LoginField name="Username" value={username} />
                <LoginField name="Password" text="Your own AirSend password" />
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-xs text-muted-foreground">
                {access.notes.map((note) => <li key={note}>{note}</li>)}
                <li>
                    {box.role === "send_as"
                        ? `Your app can send as this mailbox too: outgoing server ${IMAP_HOST}, port 587, STARTTLS, with the same username and password (SMTP must be on for your account and for the shared mailbox)`
                        : "Sending as this mailbox, from webmail or a mail app, needs the Send As role"}
                </li>
            </ul>
        </div>
    )
}

function IMAPSMTP({ email }: { email: string }) {
    const { settings, saveMultiple, isSaving } = useSettingsPersist(email)
    // Mailboxes shared with this account, from IndexedDB (synced at sign-in, on Sync and on share changes): no request here
    const shared = useSharedMailboxLists(email)
    const me = email.trim().toLowerCase()
    const sharedList = (shared?.list ?? []).filter((m) => m.owner_email.trim().toLowerCase() !== me)
    // The shared mailbox this tab works in (per tab, sessionStorage); none on the server
    const activeBox = useSyncExternalStore(noSubscription, getActiveMailbox, noMailbox)
    const activeShared = activeSharedMailbox(activeBox, sharedList)
    const imapSaved = settings?.imap_config?.enable_imap === true
    // Apple Mail profile for this account's own address (hidden when the API doesn't offer it: 404)
    const appleProfile = useAppleMailProfile()
    const [local, setLocal] = useState<ImapSmtpLocal>(DEFAULTS)
    const [dirty, setDirty] = useState(false)

    // Sync from store
    useEffect(() => {
        if (settings?.imap_config || settings?.smtp_config) {
            setLocal(imapSmtpFromSettings({ imap_config: settings?.imap_config, smtp_config: settings?.smtp_config }))
        }
    }, [settings?.imap_config, settings?.smtp_config])

    const update = <K extends keyof ImapSmtpLocal>(key: K, value: ImapSmtpLocal[K]) => {
        setLocal((prev) => ({ ...prev, [key]: value }))
        setDirty(true)
    }

    const handleSave = async () => {
        await saveMultiple(
            {
                "settings.imap_config.enable_imap": local.imap_enabled,
                "settings.smtp_config": {
                    enable_smtp: local.smtp_enabled,
                    allow_email_tracking: local.allow_tracking,
                    enable_smtp_from_alias: local.allow_aliases,
                },
            },
            {
                imap_config: { enable_imap: local.imap_enabled },
                smtp_config: {
                    enable_smtp: local.smtp_enabled,
                    allow_email_tracking: local.allow_tracking,
                    enable_smtp_from_alias: local.allow_aliases,
                },
            },
        )
        setDirty(false)
    }

    const handleReset = () => {
        if (settings?.imap_config || settings?.smtp_config) {
            setLocal(imapSmtpFromSettings(settings))
        } else {
            setLocal(DEFAULTS)
        }
        setDirty(false)
    }

    return (
        <div className="w-full space-y-8 animate-in fade-in duration-150">
            <SettingsPageHeader
                title="IMAP/SMTP"
                description="Manage external mail client protocols, credentials, read-tracking, and alias sending permissions."
                icon={<Server className="size-5" />}
                badge={<Badge variant="outline" className="text-xs font-normal">Protocols</Badge>}
            />

            <div className="space-y-6">
                {/* Working in a shared mailbox: its login first, the account's own settings below */}
                {activeShared && (
                    <SettingsSection
                        title={`IMAP login for ${activeShared.name || activeShared.owner_email}`}
                        description={`You're working in this shared mailbox (${activeShared.owner_email}). Your mail app shows it in your own account under Shared/${activeShared.owner_email}/, or add it as a separate account: IMAP port 993 with SSL/TLS. Your own account's settings are below.`}
                        icon={<Users className="size-4" />}
                        badge={<Badge variant="outline" className="text-xs font-normal">{ROLE_LABEL[activeShared.role]}</Badge>}
                        cardClassName="divide-y-0"
                    >
                        <SharedMailboxLogin box={activeShared} member={email} prominent />
                        <p className="text-xs text-muted-foreground">
                            IMAP must be on for your account (below) and for the shared mailbox.
                        </p>
                    </SettingsSection>
                )}

                {/* IMAP Section */}
                <SettingsSection
                    title="IMAP (Incoming Mail Access)"
                    description="Allow third-party desktop and mobile clients (Apple Mail, Thunderbird, Outlook) to sync emails via IMAP"
                    icon={<Radio className="size-4" />}
                >
                    <SettingToggleRow
                        label="Enable IMAP access"
                        description="Permit authenticated clients to download and sync your inbox via standard port 993 (SSL/TLS)"
                        tooltip="Allow email clients to connect via IMAP"
                        checked={local.imap_enabled}
                        onCheckedChange={(v) => update("imap_enabled", v)}
                    />
                    <div className="flex gap-2.5 pt-3 text-xs text-muted-foreground">
                        <FolderTree className="size-4 shrink-0 mt-0.5" />
                        <p>
                            In your mail app, sub-folders show under their parent (<code>Work/Projects</code>) and each label is
                            a folder under <code>Labels/</code> holding every mail with that label. Copying a mail into it adds
                            the label; deleting it there removes only the label. Labels are created, renamed and deleted here
                            on the web. Gmail-aware apps such as Thunderbird also show labels and threads as Gmail does.
                        </p>
                    </div>
                </SettingsSection>

                {/* Apple Mail: a configuration profile with the IMAP/SMTP settings of this account */}
                {appleProfile.available && (
                    <SettingsSection
                        title="Apple Mail on iPhone, iPad and Mac"
                        description={`Add ${email} to Apple Mail in one step: the profile holds the server settings, not your password.`}
                        icon={<Smartphone className="size-4" />}
                        cardClassName="divide-y-0"
                    >
                        <AppleProfileDownload busy={appleProfile.busy} onDownload={() => void appleProfile.download()} />
                        {!imapSaved && (
                            <p className="text-xs text-amber-700 dark:text-amber-400">IMAP is off for your account: turn on Enable IMAP access above first.</p>
                        )}
                    </SettingsSection>
                )}

                {/* Shared mailboxes: each opens in a mail app as its own IMAP account */}
                {sharedList.length > 0 && (
                    <SettingsSection
                        title="Shared mailboxes in your mail app"
                        description="Each mailbox shared with you shows in your own account in your mail app, under Shared/<its address>/. To keep one apart, add it as a separate IMAP account: server mail.enjoys.in, port 993, SSL/TLS"
                        icon={<Users className="size-4" />}
                    >
                        <div className="space-y-1.5 pb-3 text-xs text-muted-foreground">
                            <p>
                                Username: the shared mailbox&apos;s address, <code>*</code>, then your own address. Password: your
                                own AirSend password. Your app sees what the share gives you, as on the web, and changes to a
                                share reach it within about a minute.
                            </p>
                            <p>
                                IMAP must be on for your account and for the shared mailbox.
                                {!imapSaved && <span className="text-amber-700 dark:text-amber-400"> Yours is off: turn on Enable IMAP access above.</span>}
                            </p>
                            <p>
                                With the Send As role the same login also sends over SMTP (port 587, STARTTLS), as the shared
                                mailbox; SMTP must be on for your account and for the shared mailbox.{" "}
                                <Link href="/docs/imap-smtp#shared-mailboxes" className="underline underline-offset-2 hover:text-foreground">
                                    Setup guide
                                </Link>
                            </p>
                        </div>
                        {sharedList.map((box) => (
                            <SharedMailboxLogin key={box.owner_email} box={box} member={email} />
                        ))}
                    </SettingsSection>
                )}

                {/* SMTP Section */}
                <SettingsSection
                    title="SMTP (Outgoing Mail Delivery)"
                    description="Allow external devices and mail servers to dispatch emails through Airsend SMTP relays"
                    icon={<Send className="size-4" />}
                >
                    <SettingToggleRow
                        label="Enable SMTP submission"
                        description="Allows mail apps to send through mail.enjoys.in port 587, signing in after STARTTLS"
                        tooltip="Allow sending emails via external SMTP clients"
                        checked={local.smtp_enabled}
                        onCheckedChange={(v) => update("smtp_enabled", v)}
                    />
                    <SettingToggleRow
                        label="Allow email read-tracking"
                        description="Inject invisible tracking pixels and delivery receipts into outgoing messages"
                        tooltip="Enable read receipts and tracking pixels in outgoing mails"
                        checked={local.allow_tracking}
                        onCheckedChange={(v) => update("allow_tracking", v)}
                    />
                    <SettingToggleRow
                        label="Allow sending from configured aliases"
                        description="Permit authenticated SMTP sessions to authenticate using any authorized account alias"
                        tooltip="Send emails using any of your configured aliases"
                        checked={local.allow_aliases}
                        onCheckedChange={(v) => update("allow_aliases", v)}
                    />
                </SettingsSection>
            </div>

            <SaveSettingsBar onSave={handleSave} onReset={handleReset} show={dirty} isSaving={isSaving} />
        </div>
    )
}

export default memo(IMAPSMTP)
