import type { SignatureBuilderData } from "@/lib/mail/signature-builder";
import type { ContactsConfig } from "@/lib/contacts/cards"
import { EmailFooter, SystemEmailType } from "./account-settings.interface"
import type { AccountPlanInfo } from "./user.interface"

export interface GetUserSettingsResponse {
    message: string
    result: UserSettingsResponse
    success: boolean
    "X-API-PLATFORM STATUS": string
}


export interface UserSettingsResponse {
    id: number
    name: string
    email: string
    mailbox_size: string
    usage: string
    type: string
    settings: Settings
    folders: any[]
    tags: any[]
    throttle_configs: ThrottleConfig[]
    smtp_configs: any[]
    domain_name: DomainName | null
    plan_info?: AccountPlanInfo | null
}

interface Settings {
    id: number
    email_id: string
    blocked_sent_domain: any[]
    blocked_recepient_domain: any[]
    aliases: string[]
    forwarding_rules: ForwardingRules
    notifications: INotifications
    catch_emails: string[]
    smtp_config: SmtpConfig
    auto_reply: AutoReply
    vacationSender: VacationSender
    user: User
    security: Security
    personalization: IPersonalization
    email_settings: EmailSettings
    email_privacy: EmailPrivacy
    imap_config: ImapConfig
    calender_config: ICalenderConfig
    display: IDisplay
    auto_sync: AutoSync
    encryption: IEncryptionSettings
    folders_settings: IFoldersSettings
    composing: IComposingSettings
    signatures: ISignature[]
    last_synced_at: string | null
    sync_error: string | null
    sync_status: string | null
}

export interface ICalenderConfig {
    enable_calender: boolean
    calender_sync_interval: number | string
    notifications: boolean
    sharing: boolean
    config: Array<{
        calendar_id: string
        calendar_name: string
        calender_url: string
        sync_status: string
        last_synced_at: Date | null
        sync_error: string | null
    }>
    /** Address books of the same server (Settings → Contacts); accounts that never chose have none. */
    contacts?: ContactsConfig
}

export interface DomainName {
    id: string
    current_org_id: string | null
}
export type INotifications = {
    new_email: boolean,
    delivery_failed: boolean,
    delivery_success: boolean,
    undelivered_email: boolean,
    push_notification: boolean,
}
export interface ISignature {
    key: string;
    name: string;
    line: string;
    default: boolean;
    type: 'blob' | 'text' | 'upload';
    /** The builder's fields, when the signature was made with the signature builder (line is its HTML). */
    builder?: SignatureBuilderData;
}

type ForwardingRules = Array<{
    from: string;
    to: string;
}>

interface SmtpConfig {
    enable_smtp: boolean
    allow_email_tracking: boolean
    enable_smtp_from_alias: boolean
}

export interface AutoReply {
    enabled: boolean;
    ON_NEW_MESSAGE: { [key: string]: string };
    ON_REPLY_MESSAGE: { [key: string]: string };
}

export interface VacationSender {
    enabled: boolean;
    message?: string,
    startDate?: string
    endDate?: string,
}

interface User {
    display_name: string | null;
    first_name: string | null;
    last_name: string | null;
    use_display_name: boolean;
    timezone: string;
}

interface Security {
    password_expiration: PasswordExpiration
    change_on_first_login: boolean
    password_confirmation: boolean
}

interface PasswordExpiration {
    days: number
    enabled: boolean
}

export interface IPersonalization {
    theme: 'dark' | 'light';
    layout: 'grid' | 'list' | '2-column';
    density?: 'comfortable' | 'compact';
    composer_layout?: 'normal' | 'maximized';
    /** Swipe right / left on a mail row (touch): lib/mail/swipe-actions. Read by the desktop and phone apps too. */
    swipe_actions?: { right?: string; left?: string };
    /** Light/dark/system/scheduled, color theme and accent: lib/themes/appearance. Read by the desktop app too. */
    appearance?: {
        mode?: string;
        color_theme?: string;
        accent?: string;
        schedule_light?: string;
        schedule_dark?: string;
    };
}

export type EmailSettings = {
    excludeSpam: boolean
    confirmLinks: boolean
    keepMessages: boolean
    stickyLabels: boolean
    monthly_limit: number | string
    autoShowImages: boolean
    thresold_limit: number | string
    autoDeleteUnwanted: boolean
    system_email_reply: any
    conversationGrouping: boolean
    secure_email_enabled: boolean
    email_footer: EmailFooter
    system_email: SystemEmailType
    /** What mail from a blocked sender gets: filed to spam quietly (default), or rejected with a bounce */
    blocked_action?: BlockedAction
}

export type BlockedAction = "spam" | "bounce"

interface EmailPrivacy {
    autoShowImages: boolean
    block_email_tracking: boolean
    show_sender_favicon?: boolean
    /** Senders whose remote images always load (lib/mail/trusted-images). */
    trusted_image_senders?: string[]
}

interface ImapConfig {
    enable_imap: boolean;
}

export interface IDisplay {
    showQuota: boolean
    showCalendar: boolean
    showMeetings: boolean
    showRightSidebar: boolean
    settings: boolean
}

export interface IEncryptionSettings {
    prompt_trust_keys: boolean
    verify_key_transparency: boolean
    sign_external_messages: boolean
    attach_public_key: boolean
    default_pgp_scheme: "PGP/MIME" | "PGP/INLINE"
}

export interface IFoldersSettings {
    use_folder_colors: boolean
    inherit_parent_color: boolean
    /** The count a sidebar row shows, by folder path (lowercase); a folder not listed shows "auto". */
    count_display?: Record<string, "auto" | "unread" | "total" | "none">
    /** How inbox categories (Promotions, Social, Updates) show: chips on mail (default), tabs above the inbox, or off. */
    inbox_categories?: "chips" | "tabs" | "off"
}

export interface IComposingSettings {
    composer_mode: "normal" | "rich" | "plain"
    conversations_per_page: number
    text_direction: "ltr" | "rtl"
    default_font: string
    default_font_size: number
}

interface AutoSync {
    enabled: boolean
    interval: number
}

interface ThrottleConfig {
    id: number
    provider_name: string
    limit_per_minute: number
    limit_per_Hour: number
    limit_per_day: number
    email_id: string
}
