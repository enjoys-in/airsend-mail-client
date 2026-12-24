/** IMAP import (POST/GET/DELETE /api/v1/import/...): into the signed-in user's own mailbox. */
export interface ImapServer {
    host: string
    port: number
    tls: boolean
    username: string
    password: string
}

export interface ImapRemoteFolder {
    path: string
    name: string
    special_use: string | null
    /** Local system folder it lands in; null: a user folder of the same name. */
    imported_to: "inbox" | "sent" | "drafts" | "archive" | "spam" | "deleted" | null
    default_selected: boolean
}

export type ImportStatus = "queued" | "running" | "completed" | "failed" | "cancelled"

export interface ImportFolderProgress {
    path: string
    local: string
    total: number
    imported: number
    failed: number
    /** Already in the mailbox (same Message-ID). */
    skipped: number
}

export interface ImportJob {
    id: string
    provider: "imap"
    host: string
    port: number
    tls: boolean
    username: string
    status: ImportStatus
    total: number
    imported: number
    failed: number
    skipped: number
    folders: ImportFolderProgress[]
    error: string | null
    created_at: string
    started_at: string | null
    finished_at: string | null
}
