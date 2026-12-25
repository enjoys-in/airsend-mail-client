/** The IMAP/SMTP tab's switches, as stored in account settings. */
export interface ImapSmtpLocal {
    imap_enabled: boolean
    smtp_enabled: boolean
    allow_tracking: boolean
    allow_aliases: boolean
}

type StoredSettings = {
    imap_config?: { enable_imap?: boolean } | null
    smtp_config?: { enable_smtp?: boolean; allow_email_tracking?: boolean; enable_smtp_from_alias?: boolean } | null
} | null | undefined

/**
 * A missing setting reads as the servers read it: IMAP off (the IMAP server serves only accounts
 * with enable_imap = true), SMTP submission on (the SMTP server refuses only enable_smtp = false).
 */
export const IMAP_SMTP_DEFAULTS: ImapSmtpLocal = {
    imap_enabled: false,
    smtp_enabled: true,
    allow_tracking: false,
    allow_aliases: false,
}

export function imapSmtpFromSettings(settings: StoredSettings): ImapSmtpLocal {
    return {
        imap_enabled: settings?.imap_config?.enable_imap ?? IMAP_SMTP_DEFAULTS.imap_enabled,
        smtp_enabled: settings?.smtp_config?.enable_smtp ?? IMAP_SMTP_DEFAULTS.smtp_enabled,
        allow_tracking: settings?.smtp_config?.allow_email_tracking ?? IMAP_SMTP_DEFAULTS.allow_tracking,
        allow_aliases: settings?.smtp_config?.enable_smtp_from_alias ?? IMAP_SMTP_DEFAULTS.allow_aliases,
    }
}
