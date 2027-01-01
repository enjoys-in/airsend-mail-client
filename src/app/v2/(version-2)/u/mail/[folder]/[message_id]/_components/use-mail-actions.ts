"use client";
import { useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import moment from "moment";
import { toast } from "sonner";
import DOMPurify from "dompurify";

import { useMailStore } from "@/store/mails";
import { useMultiTabStore } from "@/store/settings/multiTabSystem";
import { API } from "@/lib/api/handler";
import { airsendDB } from "@/db";
import { adjustFolderUnreadCount, applyMailActionResult } from "@/db/mailbox-sync";
import { CustomEventKey, useCustomEvent } from "@/hooks/use-custom-event";
import { GetAllMailsPayload } from "@/lib/types/mail.interface";
import { replyFromCandidates } from "@/lib/mail/from-options";
import { isThreadUnread } from "@/lib/mail/thread-row";
import { replyThreadingFor } from "@/lib/mail/reply-headers";


/**
 * Applies an action's API response (body of PATCH /update-mail-event) to IndexedDB and the on-screen
 * list: the touched messages (the whole thread when the mail left the folder) and the folder counts.
 */
async function applyActionResult(response: any, mailId: string, currentFolder: string, removesMail: boolean) {
    const ids = await applyMailActionResult({ result: response?.result, fallbackIds: [mailId], currentFolder, removesMail });
    if (!removesMail) return;
    const gone = new Set(ids);
    const { all_emails, setAllEmails } = useMailStore.getState();
    setAllEmails(all_emails?.filter((m) => !gone.has(m.message_id)) || []);
}

/** A mail field as text: the API sends these fields in plain text, this only turns null/undefined into "". */
export function mailText(value: string | undefined | null): string {
    return value ?? "";
}

/** Mail fields commonly needed by actions */
export interface DecryptedMailFields {
    fromEmail: string;
    /** Reply-To address if set, otherwise empty string */
    replyTo: string;
    subject: string;
    plainText: string;
    recipient: string;
    recipients: string[];
}

/** Extract commonly used fields from a mail */
export function getDecryptedFields(mail: GetAllMailsPayload): DecryptedMailFields {
    // reply_to may exist at runtime even though the TS type doesn't declare it
    const rawReplyTo = (mail as any).reply_to;
    return {
        fromEmail: mailText(mail.from_email),
        replyTo: mailText(rawReplyTo),
        subject: mailText(mail.subject),
        plainText: mailText(mail.plain_text),
        recipient: mailText(mail.receipient),
        recipients: Array.isArray(mail.receipients)
            ? mail.receipients.map((r: string) => mailText(r))
            : [],
    };
}

/** Escape text for safe HTML interpolation */
function escapeHtml(str: string): string {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/** Sanitize untrusted HTML body content */
function sanitizeBody(html: string): string {
    return DOMPurify.sanitize(html, {
        ALLOWED_TAGS: ['p', 'br', 'div', 'span', 'b', 'i', 'u', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'img', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'hr'],
        ALLOWED_ATTR: ['href', 'src', 'alt', 'style', 'target', 'rel', 'class'],
    });
}

/** Build quoted reply body (HTML) */
export function buildReplyBody(mail: GetAllMailsPayload, fields: DecryptedMailFields): string {
    const safeFrom = escapeHtml(fields.fromEmail);
    const safeBody = sanitizeBody(fields.plainText);
    return `<br/><br/>
<div style="border-left:2px solid #ccc; padding-left:12px; margin-left:4px; color:#666;">
<p>On ${moment(mail.timestamp).format("ddd, MMM DD, YYYY [at] hh:mm A")}, ${safeFrom} wrote:</p>
${safeBody}
</div>`;
}

/** Build forwarded body (HTML) */
export function buildForwardBody(mail: GetAllMailsPayload, fields: DecryptedMailFields): string {
    const safeFrom = escapeHtml(fields.fromEmail);
    const safeSubject = escapeHtml(fields.subject || "");
    const safeTo = escapeHtml(fields.recipient || "");
    const safeBody = sanitizeBody(fields.plainText);
    return `<br/><br/>
<div style="border-left:2px solid #ccc; padding-left:12px; margin-left:4px; color:#666;">
<p>---------- Forwarded message ----------</p>
<p>From: ${safeFrom}</p>
<p>Date: ${moment(mail.timestamp).format("ddd, MMM DD, YYYY [at] hh:mm A")}</p>
<p>Subject: ${safeSubject}</p>
<p>To: ${safeTo}</p>
<br/>
${safeBody}
</div>`;
}

export type ReplyMode = "reply" | "reply-all" | "forward";

/** What was written in the inline reply box, carried into the compose tab it pops out to. */
export interface WrittenReply {
    to: string[];
    cc: string[];
    subject: string;
    /** The editor's HTML: the text written, the signature and the quoted original. */
    body: string;
    /** Uploaded attachments. */
    attachments: { file_id: string; filename: string; contentType: string; size: number }[];
}

/**
 * Opens a compose tab replying to, replying to all of, or forwarding `mail`. With `written` (the inline reply popped
 * out), the tab opens with what was written there; the untouched reply stays the draft baseline, so it is auto-saved.
 */
export async function openComposeFor(mail: GetAllMailsPayload, mode: ReplyMode, written?: WrittenReply) {
    const { createTabWithData } = useMultiTabStore.getState();
    const f = getDecryptedFields(mail);
    const carry = (untouched: { to: string[]; cc?: string[]; subject: string; body: string }) =>
        written
            ? {
                to: written.to,
                cc: written.cc.length > 0 ? written.cc : undefined,
                subject: written.subject,
                body: written.body,
                attachments: written.attachments.length > 0 ? written.attachments : undefined,
                draftBaseline: untouched,
            }
            : untouched;

    if (mode === "forward") {
        const subject = f.subject?.startsWith("Fwd:") ? f.subject : `Fwd: ${f.subject || ""}`;
        createTabWithData(`Fwd: ${f.subject || "(no subject)"}`, {
            from: replyFromCandidates(mail),
            ...carry({ to: [], subject, body: buildForwardBody(mail, f) }),
        });
        return;
    }

    // reply or reply-all
    const body = buildReplyBody(mail, f);
    // Use reply_to if available, otherwise fall back to from_email
    const replyAddress = f.replyTo || f.fromEmail;
    let to: string[];
    if (mail.folder === "sent") {
        to = f.recipients.length > 0 ? f.recipients : [f.recipient];
    } else {
        to = [replyAddress];
    }
    let cc: string[] = [];
    if (mode === "reply-all" && f.recipients.length > 0) {
        // Include all recipients except myself as CC
        cc = f.recipients.filter((r) => r !== f.recipient);
    }

    // In-Reply-To / References from the original's real headers, so the reply stays in the conversation everywhere
    const threading = await replyThreadingFor(mail);

    createTabWithData(`Re: ${f.subject || "(no subject)"}`, {
        ...carry({
            to: to.filter(Boolean),
            cc: cc.length > 0 ? cc : undefined,
            subject: f.subject?.startsWith("Re:") ? f.subject : `Re: ${f.subject || ""}`,
            body,
        }),
        inReplyTo: threading.inReplyTo,
        references: threading.references,
        thread_id: threading.thread_id,
        from: replyFromCandidates(mail),
    });
}

/**
 * Reusable hook for all mail-detail actions.
 * Returns action callbacks that operate on the currently‑selected mail.
 */
export function useMailActions() {
    const router = useRouter();
    const params = useParams();
    const folder = (params?.folder as string) ?? "";

    const selectedMail = useMailStore((s) => s.selectedMail);
    const setAllEmails = useMailStore((s) => s.setAllEmails);
    const setSelectedMail = useMailStore((s) => s.setSelectedMail);
    const { emit: emitMailEvent } = useCustomEvent(CustomEventKey.MailEvents);

    // ── Reply / Reply‑all / Forward (popup compose tab) ──────────────────

    const openCompose = useCallback(
        (mode: ReplyMode) => {
            if (selectedMail) openComposeFor(selectedMail, mode);
        },
        [selectedMail]
    );

    const handleReply = useCallback(() => openCompose("reply"), [openCompose]);
    const handleReplyAll = useCallback(() => openCompose("reply-all"), [openCompose]);
    const handleForward = useCallback(() => openCompose("forward"), [openCompose]);

    const { emit: emitSyncMailCounts } = useCustomEvent(CustomEventKey.SyncMailCounts);

    // ── Mark as read ─────────────────────────────────────────────────────

    /**
     * Opening a conversation reads all of it (the server marks every mail of the conversation in this folder read):
     * also when its newest mail was already read but an older one wasn't.
     */
    const handleMarkRead = useCallback(async () => {
        if (!selectedMail || !isThreadUnread(selectedMail)) return;
        const currentFolder = folder || (params?.folder as string);
        const msgId = selectedMail.message_id;
        const unreadBefore = Math.max(1, Number(selectedMail.unread_count) || 0);

        // Optimistically mark read in list + detail + sidebar unread badge
        const read = { is_read: true, unread_count: 0 };
        const latestEmails = useMailStore.getState().all_emails || [];
        setAllEmails(latestEmails.map((m) => (m.message_id === msgId ? { ...m, ...read } : m)));
        setSelectedMail({ ...selectedMail, ...read } as any);
        // The copy in the mailbox on screen (a shared mailbox's rows are not the account's own)
        const mailbox = useMailStore.getState().activeSharedMailbox;
        void airsendDB.updateMailIn(mailbox, msgId, read);
        void adjustFolderUnreadCount(currentFolder, -unreadBefore);

        try {
            const { data } = await API.handleMailEvents(
                { action: "mark_as_read", message_id: [msgId] },
                currentFolder
            );
            // The other mails of the conversation the server marked read, in this browser's copy too
            for (const id of (data?.result?.message_ids ?? []) as string[]) {
                if (id !== msgId) void airsendDB.updateMailIn(mailbox, id, { is_read: true });
            }
            await applyActionResult(data, msgId, currentFolder, false);
            if (!data?.result?.counts && currentFolder) {
                emitSyncMailCounts(currentFolder);
            }
        } catch {
            // Silently fail — non-critical
        }
    }, [selectedMail, folder, params?.folder, setAllEmails, setSelectedMail, emitSyncMailCounts]);

    // ── Delete ───────────────────────────────────────────────────────────

    const handleDelete = useCallback(async () => {
        if (!selectedMail) return;
        try {
            const currentFolder = folder || (params?.folder as string);
            const { data } = await API.handleMailEvents(
                { action: "delete", message_id: [selectedMail.message_id] },
                currentFolder
            );
            if (!data?.success) {
                toast.error(data?.message || "Delete failed");
                return;
            }
            // The whole thread leaves the folder (the server applies delete to every message of it)
            await applyActionResult(data, selectedMail.message_id, currentFolder, true);
            setSelectedMail(null as any);
            toast.success("Mail deleted");
            router.push(`/v2/u/mail/${currentFolder}`);
        } catch (err: any) {
            toast.error(err?.message || "Failed to delete");
        }
    }, [selectedMail, folder, params?.folder, setSelectedMail, router]);

    return {
        selectedMail,
        folder,
        openCompose,
        handleReply,
        handleReplyAll,
        handleForward,
        handleDelete,
        handleMarkRead,
        mailText,
        getDecryptedFields,
    };
}
