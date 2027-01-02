import { EditorAttachments } from "./editor";
import type { MailSpamInfo } from "../mail/spam-reason";
import type { DnsDiagnosticsResult } from "./domain-tools";
export interface BaseMailData {
    message_id: string;
    from: string;
    to: string;
    display_name: string;
    hasAttachment: boolean | FileAttachmentInterface[];
    timestamp: string | undefined;
    content: string;
    subject: string;
    synced: boolean
    html?: string;
}

export interface MailData extends BaseMailData {
    headers: Map<string, any>;
    receipients: string[];
    headersLine: readonly {
        key: string;
        line: string;
    }[]
    flags: string[];
    tags: string[];
    folder: string[];
    is_reply: boolean;
    trackers_detected: number
    uid: string
    reply_to?: string
    refrences?: string[]

}
export interface FileAttachmentInterface {
    type: string;
    content: Buffer;
    mimeType: string;
    partId: string;
    release: string | null;
    contentDisposition: string;
    filename: string;
    headers: Map<string, any>;
    checksum: string;
    size: number;
}

export enum DOMAIN_STATUS {
    NOT_STARTED = 'NOT STARTED',
    PENDING = 'PENDING',
    VERIFIED = 'VERIFIED',
    REJECTED = 'REJECTED'
}
export interface DomainVerificationResponse {
    id: string;
    domain_name: string;
    status: DOMAIN_STATUS;
    records: DNSRecords[];
    created_at: string | Date;
    workspace_enabled?: boolean;
    is_public?: boolean;
    metadata?: Record<string, unknown> | null;
    /** The organization the domain is in (null: none). */
    org_id?: string | null;
    org_name?: string | null;
    /** Actionable guidance next to the records (newer APIs only). */
    dns_diagnostics?: DnsDiagnosticsResult;
}

export type ExpectedDNSRecordType = {
    SPF: Answer,
    DKIM: Answer,
    DMARC: Answer
    MX: Answer,
}
export type HasRecords = {
    DKIM: Answer
} & Omit<ExpectedDNSRecordType, "DKIM">


interface Answer {
    name: string;
    type: number;
    TTL: number;
    data: string;
}
export interface MailOptions {
    from: string;
    to: Array<string>;
    cc?: Array<string>;
    bcc?: Array<string>;
    subject: string;
    text?: string;
    html: string;
}
export type CustomMailOptions = Omit<MailOptions, "text"> & {
    attachments?: Array<EditorAttachments>,
}
// export interface DNSRecords {
//     MX: Answer[];
//     SPF: Answer;
//     DKIM: Answer;
//     DMARC: Answer;
// }
export type DNSRecords = Answer

/** What Verify found for one record (the API's DnsVerification rules). */
export interface DnsRecordCheck {
    ok: boolean;
    /** Why the record does not pass. */
    reason?: string;
    /** It passes, but something is risky or unusual. */
    warnings?: string[];
}

interface Answer {
    ttl: number;
    data: string;
    name: string;
    type: number;
    status: boolean;
    /** MX, SPF, DKIM and DMARC: the check behind status. */
    check?: DnsRecordCheck;
    /** Stable record key on newer APIs: "MX" | "SPF" | "DKIM" | "DMARC" (match by key, never by name). */
    key?: string;
    /** Not needed for verification. */
    optional?: boolean;
    /** SRV (type 33): the fields DNS providers ask for; data is "priority weight port target". */
    priority?: number;
    weight?: number;
    port?: number;
    target?: string;
}
export interface GetAllMailsPayload {
    id: number|string;
    from_email: string;
    message_id: string;
    receipient: string;
    receipients: string[];
    subject: string;
    flags: string[];
    folder: string;
    tags: string[];
    is_read: boolean;
    is_replied: boolean;
    is_pinned: boolean;
    is_forwarded: boolean;
    is_starred: boolean;
    is_important: boolean;
    has_attachments: boolean;
    in_replied_to: string;
    references: string | string[];
    trackersDetected: number;
    trackers_detected: number;
    plain_text: string;
    thread_id: string;
    uid: string | undefined;
    priority: "low" | "normal" | "high" | "urgent";
    created_at: string | undefined;
    hasAttachment: boolean | {
        related: boolean;
        type: "attachment";
        contentType: string;
        contentDisposition: string;
        filename?: string | undefined;
        headers: Headers;
        headerLines: any;
        checksum: string;
        size: number;
        contentId?: string | undefined;
        cid?: string | undefined;
    }[];
    timestamp: string | undefined;
    /** Set by the server on rows served from the stream before they are flushed to the DB. */
    is_partial?: boolean;
    /** The thread is muted (mute / unmute). */
    is_muted?: boolean;
    /** List rows (one per conversation): how many mails the conversation has in the folder, and how many are unread. */
    thread_count?: number;
    unread_count?: number;
    /** When a snoozed mail comes back to the inbox (RFC3339), null when not snoozed. */
    snoozed_until?: string | null;
    /** What intake recorded about its spam check (a blocked sender, the spam filter's verdict); null or absent when none. */
    spam_info?: MailSpamInfo | null;
}

export interface PGPKeyPair {
    publicKey: string;
    privateKey: string;
    revocationCertificate?: string;
}

export interface EncodedMessageResponse {
    chiper_text: string, k: string, open_pgp: PGPKeyPair
}