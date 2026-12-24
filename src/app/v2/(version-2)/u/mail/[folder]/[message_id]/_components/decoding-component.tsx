"use client"
import React from 'react'
import { useRouter } from 'next/navigation'
import PostalMime from "postal-mime"
import { MailIframe } from './mail-iframe'
import { loadRawMail, MailNotFoundError } from '@/lib/mail/load-raw-mail';
import FileAttachment from '../../../_components/file-attachment'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { findCalendarPart } from '@/lib/calendar/ics-invite'
import InviteCard from './invite-card'
import { detectOtp, notifyOtpDiscovered } from '@/lib/mail/otp-detector'

/** Shown while the mail body loads, and when it could not be fetched. */
const MailBodyFallback = () => (
    <div className="space-y-4 p-4">
        <div className="flex flex-col space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-[90%]" />
            <Skeleton className="h-4 w-[95%]" />
        </div>
        <div className="flex flex-col space-y-2">
            <Skeleton className="h-4 w-[92%]" />
            <Skeleton className="h-4 w-[88%]" />
            <Skeleton className="h-4 w-[85%]" />
        </div>
        <div className="flex flex-col space-y-2">
            <Skeleton className="h-4 w-[88%]" />
            <Skeleton className="h-4 w-[92%]" />
            <Skeleton className="h-4 w-[85%]" />
        </div>
    </div>
)

/**
 * The mail body, loaded on the client so the local cache (memory, then IndexedDB) is checked before
 * the network (see lib/mail/load-raw-mail.ts).
 */
const DecodingComponent = ({ folder, message_id }: { folder: string, message_id: string }) => {
    const router = useRouter()
    const [html, setHtml] = React.useState<string | null>(null);
    const [attachments, setAttachments] = React.useState<any[]>([]);
    // Calendar invitation (text/calendar part or .ics attachment), shown as a card
    const inviteIcs = React.useMemo(() => findCalendarPart(attachments), [attachments]);

    React.useEffect(() => {
        // One mail per mount (the page keys this component by message_id)
        let cancelled = false
        ;(async () => {
            let raw: string
            try {
                raw = await loadRawMail(message_id)
            } catch (error) {
                if (cancelled) return
                if (error instanceof MailNotFoundError) {
                    router.replace(`/v2/u/mail/${folder}?message_id=${message_id}&no_data=true`)
                    return
                }
                console.error(`Could not load mail ${message_id}:`, error instanceof Error ? error.message : error)
                return
            }
            try {
                const email = await PostalMime.parse(raw);
                if (cancelled) return
                setAttachments(email.attachments);
                const detected = detectOtp(email.subject, email.text, email.html, email.from?.address);
                if (detected) notifyOtpDiscovered(message_id, detected);
                setHtml(email.html || "No HTML content");
            } catch {
                if (!cancelled) setHtml("Message could not be decrypted")
            }
        })()
        return () => { cancelled = true }
    }, [folder, message_id, router]);

    // Also stays up when the body could not be fetched (logged above)
    if (html === null) return <MailBodyFallback />

    return (
        <div>

            {inviteIcs && <InviteCard ics={inviteIcs} />}
            <MailIframe html={html} />
            {
                attachments.length > 0 &&
                <>
                    <Separator className='border border-amber-200' />
                    <FileAttachment
                        attachments={attachments}
                        messageId={message_id}
                    />
                </>

            }
        </div>
    )
}

export default DecodingComponent
