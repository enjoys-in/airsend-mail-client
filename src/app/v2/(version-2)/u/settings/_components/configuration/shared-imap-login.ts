/**
 * How a mailbox shared with the account is opened in a mail app (airsend-imap-server, connector/shared.go):
 * a separate IMAP account whose username is `<shared mailbox>*<member>` (a literal "*"), signed in with the
 * member's own password. What the app may do follows the share, as on the web (shareAccess).
 *
 * SMTP has no such login: apiv2's submission server (OutgoingMailHandlers.HandleAuthenticate) signs in only a
 * mailbox's own address or alias, and its sender rule (SenderPolicy.smtpSenderVerdict) has no shared mailboxes,
 * so sending as a shared mailbox is done from webmail (Send As role).
 *
 * No React here, so it runs under the unit test (shared-imap-login.test.ts).
 */
import { shareAccess } from "@/lib/mail/folder-menu"

type ShareRole = "read" | "manage" | "send_as"
type ShareScope = "mailbox" | "folders"

const norm = (email: string | null | undefined) => (email ?? "").trim().toLowerCase()

/** IMAP username of `member` for `sharedMailbox`, as the IMAP server builds it (SharedLogin). "" if either is missing. */
export function sharedImapUsername(sharedMailbox: string | null | undefined, member: string | null | undefined): string {
    const owner = norm(sharedMailbox)
    const me = norm(member)
    if (!owner.includes("@") || !me.includes("@")) return ""
    return `${owner}*${me}`
}

export interface SharedImapAccess {
    /** Move, delete, flag and label mail (manage or send_as). */
    canChangeMail: boolean
    /** Create, rename and delete folders (manage or send_as on the whole mailbox). */
    canEditFolders: boolean
    /** A share of some folders: only those show, and no labels. */
    someFolders: boolean
    /** One line per limit, for the settings page. */
    notes: string[]
}

/** What a share lets a mail app do, as the IMAP server enforces it (the web's rules). */
export function sharedImapAccess(role: ShareRole | null | undefined, scope: ShareScope | null | undefined): SharedImapAccess {
    const { canManage, canEditFolders } = shareAccess(role, scope)
    const someFolders = scope === "folders"
    const notes = [
        canManage
            ? "Can change mail: move, delete, flag and label it"
            : "Read only: you can read mail and mark it read or unread",
        canEditFolders
            ? "Can create, rename and delete folders"
            : "Can't change folders (that needs Manage on the whole mailbox)",
    ]
    if (someFolders) notes.push("Shows only the folders shared with you, and no labels")
    return { canChangeMail: canManage, canEditFolders, someFolders, notes }
}

/** The shared mailbox this tab works in (getActiveMailbox), when it is one of `list`; else null. */
export function activeSharedMailbox<T extends { owner_email: string }>(active: string | null | undefined, list: readonly T[]): T | null {
    const box = norm(active)
    if (!box) return null
    return list.find((m) => norm(m.owner_email) === box) ?? null
}
