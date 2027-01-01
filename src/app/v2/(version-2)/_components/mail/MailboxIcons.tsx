import { Archive, BellRing, CalendarClock, Clock, File, Inbox, Send, Trash, Folder, Mailbox, Users } from "lucide-react";
import { canonicalSystemPath } from "@/lib/mail/mailbox-aliases";

export const MailBoxIcon = ({name}:{name: string}) => {
    let Icon = Folder
    // Any name of a system mailbox ("Junk Email", "Deleted Items") draws that mailbox's icon
    name = canonicalSystemPath(name) ?? name.toLocaleLowerCase()
    switch (name) {
        case "inbox":
            Icon = Inbox
            break;
        case "sent":
        case "sent items":
        case "outbox":
            Icon = Send
            break;
        case "drafts":
            Icon = File
            break;
        case "junk":
        case "spam":
            Icon = Mailbox
            break;
        case "archive":
            Icon = Archive
            break;
        case "snoozed":
            Icon = Clock
            break;
        // The Scheduled view (not a mailbox), drawn like the rows around it
        case "scheduled":
            Icon = CalendarClock
            break;
        // The Follow-ups and Mail merge views (not mailboxes)
        case "follow-ups":
            Icon = BellRing
            break;
        case "mail-merge":
            Icon = Users
            break;
        case "trash":
        case "deleted":
        case "delete items":
        case "bin":
            Icon = Trash
            break;
        default:
            break;
    }
    return <Icon  className="mr-2 h-4 w-4" />
}