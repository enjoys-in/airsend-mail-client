"use client"
import React, { useRef, } from "react";
import { decode } from "@msgpack/msgpack";
import { useSockets } from "@/hooks/useSockets";
import { SocketEventConstants } from "@/lib/sockets/socket-constants";
import { Loader2 } from "lucide-react";
import useAudio from "@/hooks/useAudio";
import { airsendDB, db } from "@/db";
import { countsAfterArrival } from "@/lib/mail/thread-row";
import { collectFromMails } from "@/db/contacts";
import { contactsConfig } from "@/lib/contacts/cards";
import { GetAllMailsPayload } from "@/lib/types/mail.interface";
import { useMailStore } from '../../store/mails/index';
import { shiftFolderCount } from "@/db/mailbox-sync";
import { useSettingsStore } from "@/store/settings";

/** Folders (canonical paths) whose new mail is the user's own and never unread. */
const NO_UNREAD_FOLDERS = new Set(["sent", "drafts", "deleted"])

const NewMailRecived = () => {
    const { socket } = useSockets()
    const audio = useAudio("/notification.mp3")
    // Use granular selector — only subscribe to what's needed
    const setAllEmails = useMailStore((s) => s.setAllEmails)

    const timeoutRef = useRef<NodeJS.Timeout | null>(null)
    const [hasNewMessage, setHasNewMessage] = React.useState(false);
    const [ogTitle, setOgTitle] = React.useState('');
    const [toggleTitle, setToggleTitle] = React.useState(false);
    const [isNewReceived, setIsNewReceived] = React.useState(false)
    React.useEffect(() => {
        setOgTitle(document.title)
        const handleNewMail = async (data: Uint8Array) => {
            const obj = decode(data) as GetAllMailsPayload;
            // Ensure timestamp is always set
            if (!obj.timestamp) {
                obj.timestamp = obj.created_at || new Date().toISOString();
            }
            setIsNewReceived(true);
            setHasNewMessage(true);
            // The new-mail sound follows the "New email arrival" notification setting
            if (useSettingsStore.getState().settings?.notifications?.new_email !== false) audio.play()

            const account = airsendDB.getMailAccount()
            const mailAccount = obj.receipient || account

            // The new mail becomes its conversation's row: one more mail, one more unread (the counts the list shows)
            const threadKey = obj.thread_id || obj.message_id
            const folderKey = (obj.folder || "inbox").toLowerCase()
            if (threadKey && mailAccount) {
                const previous = await db.mails
                    .where("receipient").equalsIgnoreCase(mailAccount)
                    .filter((m) => (m.thread_id || m.message_id) === threadKey && (m.folder ?? "").toLowerCase() === folderKey && m.message_id !== obj.message_id)
                    .toArray()
                    .catch(() => [])
                const newest = previous.sort((a, b) => new Date(b.timestamp || b.created_at || 0).getTime() - new Date(a.timestamp || a.created_at || 0).getTime())[0]
                Object.assign(obj, countsAfterArrival(newest, obj))
            }

            // Store in IDB (use putItem to upsert — avoids ConstraintError
            // when EventBridge's message.received handler already inserted it)
            await airsendDB.putItem("mails", obj)
            // Whoever wrote it is offered in To, Cc and Bcc from now on
            // (not from a mailbox shared with them: its correspondents aren't theirs)
            if (mailAccount && mailAccount.toLowerCase() === account?.toLowerCase() && contactsConfig(useSettingsStore.getState().settings?.calender_config?.contacts).collect) {
                void collectFromMails(mailAccount, [obj])
            }

            // Only prepend to the mail list if the incoming mail belongs
            // to the mailbox (own or shared) and folder the user is currently viewing
            const { selected_mailbox: currentFolder, activeSharedMailbox } = useMailStore.getState()
            const onScreen = (activeSharedMailbox || account || "").toLowerCase() === (mailAccount || "").toLowerCase()
            if (onScreen && currentFolder && obj.folder?.toLowerCase() === currentFolder.toLowerCase()) {
                const currentEmails = useMailStore.getState().all_emails
                // Dedupe: the Dexie live query may already have added this mail
                setAllEmails([
                    obj as any,
                    ...(currentEmails || []).filter((m) => m.message_id !== obj.message_id),
                ])
            }

            // +1 total, +1 unread in the stored folder row of the mailbox the mail came to (the sidebar
            // reads it live). Mail landing in Sent/Drafts/Trash is the user's own: it doesn't count as unread.
            const mailFolder = obj.folder || "INBOX"
            const unreadDelta = NO_UNREAD_FOLDERS.has(mailFolder.toLowerCase()) ? 0 : 1
            void shiftFolderCount(mailFolder, "total_count", 1, mailAccount)
                .then(() => shiftFolderCount(mailFolder, "unread_count", unreadDelta, mailAccount))
        }
        socket.on(SocketEventConstants.NEW_MAIL_RECEIVED, handleNewMail)
        const handleChangeToDefault = () => {
            if (document.visibilityState === 'visible') {
                setHasNewMessage(false);
                setIsNewReceived(false);
            }
        }

        document.addEventListener('visibilitychange', handleChangeToDefault);
        return () => {
            socket.off(SocketEventConstants.NEW_MAIL_RECEIVED, handleNewMail);
            document.removeEventListener('visibilitychange', handleChangeToDefault)
        }
    }, [])

    React.useEffect(() => {
        if (hasNewMessage) {
            timeoutRef.current = setTimeout(() => {
                setIsNewReceived(false)
            }, 2000)
            const interval = setInterval(() => {
                setToggleTitle((prev) => !prev);
            }, 1000);

            return () => {
                if (timeoutRef.current) {
                    clearTimeout(timeoutRef.current)
                }
                clearInterval(interval);
            }
        } else {
            document.title = ogTitle;
        }
    }, [hasNewMessage]);

    React.useEffect(() => {
        if (hasNewMessage) {
            document.title = toggleTitle ? "1 New Mail" : ogTitle;
        }
    }, [toggleTitle]);

    return isNewReceived ? <div className="fixed bottom-5 right-2">
        <span className="inline-flex items-center justify-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-700" >
            <Loader2 className="-ms-1 me-1.5 h-4 w-4 animate-spin" />
            <p className="whitespace-nowrap text-sm">New Mail Received</p>
        </span>
    </div> : null

}

export default NewMailRecived