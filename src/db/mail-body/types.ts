/**
 * A cached mail body: PGP ciphertext only (see lib/mail/load-raw-mail.ts). Decryption keys never
 * come here: they stay in memory (lib/mail/mail-keys.ts). Drafts are never stored.
 */
export interface MailBodyEntry {
  /** The mailbox the copy belongs to (own or shared), lowercase. */
  mailbox: string
  message_id: string
  /** Armored PGP message, as get-encoded-mail returns it. */
  chiper_text: string
  /** Version of the mailbox key it was encrypted for. */
  key_version: string
  rev: string | number
  /** chiper_text length (bytes, armored text is ASCII). */
  size: number
  cached_at: number
  last_access: number
}

/** Bodies over this size are not stored. */
export const MAX_BODY_BYTES = 10 * 1024 * 1024
/** Total size kept across all mailboxes. */
export const MAX_TOTAL_BYTES = 200 * 1024 * 1024
/** Bodies kept per mailbox. */
export const MAX_PER_MAILBOX = 5000

/** Where bodies are stored: browser SQLite (OPFS, in a worker), or IndexedDB where that is unavailable. */
export interface BodyBackend {
  readonly kind: "sqlite" | "indexeddb"
  get(mailbox: string, messageId: string): Promise<MailBodyEntry | undefined>
  put(entry: MailBodyEntry): Promise<void>
  deleteIds(mailbox: string, messageIds: string[]): Promise<void>
  deleteMailbox(mailbox: string): Promise<void>
  /** Drop every mailbox not in `keep`; resolves with the mailboxes dropped. */
  prune(keep: string[]): Promise<string[]>
  /** Delete everything (the device wipe). */
  wipe(): Promise<void>
}
