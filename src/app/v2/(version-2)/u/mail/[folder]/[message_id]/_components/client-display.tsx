"use client";
import {
    ChevronDown,
    ChevronLeft,
    Forward,
    Lock,
    MoreVertical,
    Paperclip,
    Reply,
    Trash2,
} from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useOwnAvatar } from "@/hooks/use-own-avatar";
import { cn, filterNameAndEmail, formattedName } from "@/lib/utils";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import React, { Fragment, useEffect, useMemo, useState } from "react";

import { useRouter } from "next/navigation";
import moment from "moment";

import { Separator } from "@/components/ui/separator";

import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";

import { MailDisplaySkeleton, MailHeaderSkeleton } from "./mail-skeleton";
import { useMailStore } from "@/store/mails";
import { useSettingsStore } from "@/store/settings";
import { airsendDB } from "@/db";
import { getActiveMailbox } from "@/lib/api/mailbox-context";

import { MailDropdown } from "./menu-dropdown";
import type { MailMenuRequest } from "../../_components/mail-menu-items";
import { removesMail, runMailAction } from "@/lib/mail/mail-actions";
import { canonicalSystemPath } from "@/lib/mail/mailbox-aliases";
import { MailStatusIndicators } from "../../_components/MailStatusIndicators";
import { PriorityMark } from "../../_components/PriorityMark";
import { DomainFavicon, getAvatarColor } from "../../_components/DomainFavicon";
import { VerifiedSenderTick } from "../../_components/VerifiedSenderTick";
import { isVerifiedSender } from "@/lib/mail/mail-categories";
import { useMailActions, mailText } from "./use-mail-actions";
import { isThreadUnread } from "@/lib/mail/thread-row";
import { useInboxLayout } from "@/hooks/use-inbox-layout";
import { OtpCard } from "@/components/common/otp-card";
import { detectOtp, otpCache, OTP_DISCOVERED_EVENT, type OtpInfo } from "@/lib/mail/otp-detector";
import { loadRawMail } from "@/lib/mail/load-raw-mail";
import { headerAddresses, isFromAddress, mailedByDomain, mailingList, nameAndAddress, replyToAddresses } from "@/lib/mail/header-fields";
import { recipientSummary } from "./recipient-summary";

const ClientDisplay = ({
    folder,
    message_id,
}: {
    folder: string;
    message_id: string;
}) => {
    const router = useRouter();

    // Granular selectors — destructuring the whole store re-rendered the header
    // on every unrelated change (all_emails, checkedItems, loading, ...).
    const storedMail = useMailStore((s) => s.selectedMail);
    const setSelectedMail = useMailStore((s) => s.setSelectedMail);
    const activeSharedMailbox = useMailStore((s) => s.activeSharedMailbox);
    const activeSharedRole = useMailStore((s) => s.activeSharedRole);
    const canManage = !activeSharedMailbox || activeSharedRole === "manage" || activeSharedRole === "send_as";
    const canSendAs = !activeSharedMailbox || activeSharedRole === "send_as";
    // Ignore a selectedMail left over from a different message (browser back /
    // forward, direct URL) — it showed the wrong mail's header.
    const selectedMail =
        storedMail && storedMail.message_id === message_id ? storedMail : null;

    const inboxLayout = useInboxLayout()
    const isColumnSplit = inboxLayout === "column";

    const {
        handleReply,
        handleReplyAll,
        handleForward,
        handleDelete,
        handleMarkRead,
    } = useMailActions();

    const senderEmail = useMemo(
        () => (selectedMail ? mailText(selectedMail.from_email) : ""),
        [selectedMail?.from_email]
    );
    // The same avatar as in the list: the sender's logo when the setting is on (not for our own mail), else initials
    const showFavicon = useSettingsStore((s) => s.settings?.email_privacy?.show_sender_favicon ?? false);
    const senderName = useMemo(() => (senderEmail ? filterNameAndEmail(senderEmail, senderEmail) : ""), [senderEmail]);
    const isSentByMe =
        !!selectedMail?.receipient && senderEmail.toLowerCase().includes(mailText(selectedMail.receipient).toLowerCase());
    const decryptedSubject = useMemo(
        () => (selectedMail ? mailText(selectedMail.subject) : ""),
        [selectedMail?.subject]
    );
    const decryptedRecipient = useMemo(
        () => (selectedMail ? mailText(selectedMail.receipient) : ""),
        [selectedMail?.receipient]
    );
    // From the raw mail the body loads too (cached): "mailed-by", the envelope sender's domain (Return-Path),
    // "reply-to", where a reply goes (Reply-To, else the sender), every To and Cc address, and the mailing list (List-Id)
    const [rawFields, setRawFields] = useState<{
        id: string; mailedBy: string | null; replyTo: string[]; to: string[]; cc: string[]; list: string | null;
    } | null>(null);
    useEffect(() => {
        let cancelled = false;
        loadRawMail(message_id)
            .then((raw) => {
                if (!cancelled) setRawFields({
                    id: message_id, mailedBy: mailedByDomain(raw), replyTo: replyToAddresses(raw),
                    to: headerAddresses(raw, "to"), cc: headerAddresses(raw, "cc"), list: mailingList(raw),
                });
            })
            .catch(() => { if (!cancelled) setRawFields({ id: message_id, mailedBy: null, replyTo: [], to: [], cc: [], list: null }); });
        return () => { cancelled = true; };
    }, [message_id]);
    const shownFields = rawFields?.id === message_id ? rawFields : null;
    const mailedByShown = shownFields?.mailedBy ?? null;
    const ccShown = shownFields?.cc ?? [];
    const mailingListShown = shownFields?.list ?? null;
    // The sender's name and address, apart (the header used to show them run together)
    const sender = useMemo(() => nameAndAddress(senderEmail), [senderEmail]);
    // The account's own mail shows its profile picture, when it has one
    const own = useOwnAvatar();
    const ownPicture = own.url && isFromAddress(senderEmail, own.email) ? own.url : undefined;
    const replyToShown = shownFields?.replyTo.length ? shownFields.replyTo.join(", ") : sender.address;
    // Mail in Sent (or sent by the account): no verified tick, no reply-to
    const inSent =
        isSentByMe || canonicalSystemPath(selectedMail?.folder) === "sent" || canonicalSystemPath(folder) === "sent";
    const decryptedRecipients = useMemo(
        () => {
            if (!selectedMail?.receipients) return [];
            if (!Array.isArray(selectedMail.receipients)) return [mailText(selectedMail.receipients as any)];
            return selectedMail.receipients.map((r: string) => mailText(r));
        },
        [selectedMail?.receipients]
    );

    const decryptedPlainText = useMemo(
        () => (selectedMail ? mailText(selectedMail.plain_text) : ""),
        [selectedMail?.plain_text]
    );

    const [liveOtp, setLiveOtp] = useState<OtpInfo | null>(() => {
        return otpCache.get(message_id) || detectOtp(decryptedSubject, decryptedPlainText, null, senderEmail);
    });

    useEffect(() => {
        const cached = otpCache.get(message_id);
        if (cached) {
            setLiveOtp(cached);
            return;
        }
        const detected = detectOtp(decryptedSubject, decryptedPlainText, null, senderEmail);
        if (detected) {
            setLiveOtp(detected);
            otpCache.set(message_id, detected);
        }
    }, [message_id, decryptedSubject, decryptedPlainText, senderEmail]);

    useEffect(() => {
        const handler = (e: Event) => {
            const customEvent = e as CustomEvent<{ messageId: string; info: OtpInfo }>;
            if (customEvent.detail?.messageId === message_id) {
                setLiveOtp(customEvent.detail.info);
            }
        };
        window.addEventListener(OTP_DISCOVERED_EVENT, handler);
        return () => window.removeEventListener(OTP_DISCOVERED_EVENT, handler);
    }, [message_id]);

    useEffect(() => {
        if (selectedMail) return;
        let cancelled = false;
        // The copy in the mailbox on screen: the shared mailbox being viewed, else this account's own
        // (another signed-in account may hold the same message)
        airsendDB.getMailIn(activeSharedMailbox ?? getActiveMailbox(), message_id)
            .then((item) => {
                if (!cancelled && item) setSelectedMail(item as any);
            });
        return () => {
            cancelled = true;
        };
    }, [selectedMail, message_id, setSelectedMail, activeSharedMailbox]);

    // Mark as read when user views the mail
    useEffect(() => {
        if (selectedMail && isThreadUnread(selectedMail)) {
            handleMarkRead();
        }
    }, [selectedMail?.message_id, selectedMail?.is_read, selectedMail?.unread_count]);

    // The "more" menu runs through the same dispatcher as the list's right-click menu
    const handleMenuAction = async (request: MailMenuRequest) => {
        if (!selectedMail) return;
        const outcome = await runMailAction({ ...request, message_id: [selectedMail.message_id] }, folder, {
            navigate: router.push,
        });
        // Back to the list when the mail left this folder, or was marked unread
        if (outcome === "done" && (removesMail(request.action) || request.action === "mark_as_unread")) {
            setSelectedMail(null as any);
            router.push(`/v2/u/mail/${folder}`);
        }
    };
    if (!selectedMail)
        return (
            <Fragment>
                <MailHeaderSkeleton folder={folder} />
                <MailDisplaySkeleton />
            </Fragment>
        );

    return (
        <Fragment>
            <div className="flex ml-1 items-center gap-4 py-2">
                <Button
                    size="icon"
                    variant="ghost"
                    className={cn(
                        "bg-muted-foreground/50 dark:bg-muted/50 hover:rounded-xl rounded-full",
                        isColumnSplit && "lg:hidden"
                    )}
                    onClick={() => router.push(`/v2/u/mail/${folder}`)}
                >
                    <ChevronLeft />
                </Button>

                <div className="flex flex-col gap-1 min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center gap-3 min-w-0">
                        <h2 className="text-lg font-bold truncate min-w-0">{decryptedSubject}</h2>
                        <MailStatusIndicators item={selectedMail as any} />
                        <PriorityMark priority={selectedMail?.priority} withLabel />
                        {(selectedMail?.has_attachments || (Array.isArray(selectedMail?.hasAttachment) && (selectedMail?.hasAttachment as any[]).length > 0)) && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground flex-shrink-0">
                                <Paperclip className="w-3.5 h-3.5" />
                            </span>
                        )}
                        <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0 ml-auto">
                            {moment(selectedMail?.timestamp).format("MMM DD, YYYY hh:mm A")}
                        </span>
                    </div>
                </div>
            </div>

            <Separator className="my-2" />

            {/* Verification / Security Code Requested Banner */}
            {liveOtp && (
                <div className="px-1 md:px-4 py-2">
                    <OtpCard otp={liveOtp} />
                </div>
            )}

            <div className="flex flex-col lg:flex-row justify-between items-start md:px-4 pb-2 md:pl-1">
                <div className="flex items-center text-sm flex-1 md:gap-2">
                    {ownPicture ? (
                        <Avatar className="h-9 w-9">
                            <AvatarImage src={ownPicture} alt="You" className="object-cover" />
                            <AvatarFallback className={cn("text-xs font-semibold", getAvatarColor(senderName))}>
                                {formattedName(senderName)}
                            </AvatarFallback>
                        </Avatar>
                    ) : showFavicon && !isSentByMe ? (
                        <DomainFavicon
                            email={senderEmail}
                            initials={formattedName(senderName)}
                            colorClass={getAvatarColor(senderName)}
                            isSpam={canonicalSystemPath(selectedMail.folder) === "spam" || canonicalSystemPath(folder) === "spam"}
                        />
                    ) : (
                        <Avatar className="h-9 w-9">
                            <AvatarFallback className={cn("text-xs font-semibold", getAvatarColor(senderName))}>
                                {formattedName(senderName)}
                            </AvatarFallback>
                        </Avatar>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col ml-2 md:ml-0">
                        <div className="flex flex-col sm:flex-row gap-2 align-text-bottom">
                            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5">
                                {sender.name && <span className="font-semibold">{sender.name}</span>}
                                {sender.address && (
                                    <span className={cn(sender.name ? "font-normal text-muted-foreground" : "font-semibold")}>
                                        {sender.name ? `<${sender.address}>` : sender.address}
                                    </span>
                                )}
                                {/* On the right of the address; never on mail in Sent or Spam */}
                                {senderEmail && !inSent && isVerifiedSender(selectedMail.tags, canonicalSystemPath(selectedMail.folder) === "spam" || canonicalSystemPath(folder) === "spam") && (
                                    <VerifiedSenderTick from={senderEmail} />
                                )}
                            </div>
                        </div>
                        <div className="flex min-w-0 flex-row gap-2 items-center">
                            {selectedMail.folder === "sent" ? (
                                <div
                                    className="min-w-0 truncate text-sm text-muted-foreground [contain:inline-size]"
                                    title={decryptedRecipients.join(", ")}
                                >
                                    To: {recipientSummary(decryptedRecipients)}
                                </div>
                            ) : (
                                <span className="group relative text-xs text-zinc-500 cursor-pointer">
                                    To me
                                    <span className="absolute left-0 top-full mt-1 hidden group-hover:block rounded-md bg-black text-white text-[10px] px-2 py-1 whitespace-nowrap shadow-md z-10">
                                        {decryptedRecipient}
                                    </span>
                                </span>
                            )}
                            <Tooltip>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size={"icon"}
                                                variant={"ghost"}
                                                className="w-5 h-5"
                                            >
                                                <ChevronDown size={10} />
                                            </Button>
                                        </TooltipTrigger>
                                    </PopoverTrigger>
                                    {/* Under the chevron, from its left edge (centered, the wide box reached far to the left);
                                        it stays on screen near the edges, and goes above only when there's no room below */}
                                    <PopoverContent
                                        side="bottom"
                                        align="start"
                                        sideOffset={6}
                                        collisionPadding={12}
                                        className="w-auto min-w-[280px] max-w-[min(450px,calc(100vw-24px))] p-3 overflow-hidden"
                                    >
                                        <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm min-w-0">
                                            <div className="text-right text-muted-foreground">from:</div>
                                            <div className="truncate">
                                                {sender.name && <strong>{sender.name} </strong>}
                                                <span className={sender.name ? "text-muted-foreground" : "font-semibold"}>
                                                    {sender.name ? `<${sender.address}>` : sender.address}
                                                </span>
                                            </div>

                                            {!inSent && replyToShown && (
                                                <>
                                                    <div className="text-right text-muted-foreground">reply-to:</div>
                                                    <div className="break-all">{replyToShown}</div>
                                                </>
                                            )}

                                            <div className="text-right text-muted-foreground">to:</div>
                                            <div className="max-h-32 overflow-y-auto break-all">
                                                {shownFields?.to.length
                                                    ? shownFields.to.join(", ")
                                                    : selectedMail.folder === "sent"
                                                        ? decryptedRecipients.join(", ")
                                                        : decryptedRecipient}
                                            </div>

                                            {ccShown.length > 0 && (
                                                <>
                                                    <div className="text-right text-muted-foreground">cc:</div>
                                                    <div className="max-h-32 overflow-y-auto break-all">{ccShown.join(", ")}</div>
                                                </>
                                            )}

                                            <div className="text-right text-muted-foreground">date:</div>
                                            <div>
                                                {moment(selectedMail?.timestamp).format("lll")}
                                            </div>

                                            <div className="text-right text-muted-foreground">subject:</div>
                                            <div className="line-clamp-2 break-all">{decryptedSubject}</div>

                                            {mailingListShown && (
                                                <>
                                                    <div className="text-right text-muted-foreground">mailing list:</div>
                                                    <div className="break-all">{mailingListShown}</div>
                                                </>
                                            )}

                                            {mailedByShown && (
                                                <>
                                                    <div className="text-right text-muted-foreground">mailed-by:</div>
                                                    <div className="truncate">{mailedByShown}</div>
                                                </>
                                            )}

                                            <div className="text-right text-muted-foreground">security:</div>
                                            <div className="flex items-center gap-1">
                                                <Lock size={10} />
                                                Standard encryption (TLS)
                                            </div>
                                        </div>
                                    </PopoverContent>
                                </Popover>
                                <TooltipContent>Show details</TooltipContent>
                            </Tooltip>
                        </div>
                    </div>
                </div>
                <div className="w-full lg:w-auto flex justify-end">
                    {canSendAs && (
                    <>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                onClick={handleReply}
                                variant="ghost"
                                size="icon"
                                disabled={!selectedMail}
                            >
                                <Reply className="h-4 w-4" />
                                <span className="sr-only">Reply</span>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Reply</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                onClick={handleForward}
                                variant="ghost"
                                size="icon"
                                disabled={!selectedMail}
                            >
                                <Forward className="h-4 w-4" />
                                <span className="sr-only">Forward</span>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Forward</TooltipContent>
                    </Tooltip>
                    </>
                    )}

                    {canManage && (
                    <AlertDialog>
                        <AlertDialogTrigger
                            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                        >
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <div>
                                        <Trash2 className={cn("h-4 w-4")} />
                                        <span className="sr-only">Trash</span>
                                    </div>
                                </TooltipTrigger>
                                <TooltipContent>Delete</TooltipContent>
                            </Tooltip>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    This action cannot be undone. This will permanently delete
                                    this mail from your account.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                    className="bg-red-500 hover:bg-red-600 text-white"
                                    onClick={handleDelete}
                                >
                                    Delete
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                    )}
                    <MailDropdown mail={selectedMail} folder={folder} onAction={(request) => void handleMenuAction(request)}>
                        <Button variant="ghost" size="icon" disabled={!selectedMail}>
                            <MoreVertical className="h-4 w-4" />
                            <span className="sr-only">More</span>
                        </Button>
                    </MailDropdown>
                </div>
            </div>
        </Fragment>
    );
};

export default ClientDisplay;
