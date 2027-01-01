type MailAction =
    | "delete"
    | "delete_all"
    | "mark_as_read"
    | "mark_as_unread"
    | "mark_all_as_read"
    | "mark_all_as_unread"
    | "block"
    | "report"
    | "move"
    | "copy"
    | "move_all"
    | "copy_all"
    | "pin"
    | "unpin"
    | "archive"
    | "unarchive"
    | "spam"
    | "unspam"
    | "read"
    | "unread"
    | "flag"
    | "unflag"
    | "star"
    | "unstar"
    | "importance"
    | "unimportance"
    | "move-to-folder"
    | "add_label"
    | "remove_label"
    | "snooze"
    | "unsnooze"
    | "mute"
    | "unmute";
export interface MailEventData {
    action: MailAction;
    id?: number[]
    message_id?: string[]
    /** Target folder of a move (canonical path, e.g. "spam", "deleted"). */
    folder_path?: string
    /** Label path for add_label / remove_label (the `path` from get-folder-labels?type=LABEL). */
    label?: string
    /** When a snoozed mail comes back to the inbox (RFC3339). */
    until?: string
    /** unspam: also always allow each mail's sender address, or its whole domain */
    allow?: "sender" | "domain"
    /**
     * Omitted or true: the whole conversation of each named mail (a list row). false: only the named mails, in the
     * folder the request is made for (one message of the conversation view).
     */
    whole_thread?: boolean
}
