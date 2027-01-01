"use client"
import { airsendDB } from '@/db';
import React, { useCallback } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Checkbox } from "@/components/ui/checkbox"
import { Star, Trash2, Archive, Flag, Mail, MailOpen, Clock, Pin, FolderInput, ShieldAlert } from "lucide-react";
import { Badge } from '@/components/ui/badge';

import { cn, filterNameAndEmail, formattedName } from '@/lib/utils';
import { useMailStore } from '@/store/mails';
import { RiAttachment2 } from '@remixicon/react';

import { useParams, useRouter } from 'next/navigation';
import { EmailContextMenu } from './EmailContextMenu';
import { MailStatusIndicators } from './MailStatusIndicators';
import { DomainFavicon, getAvatarColor } from './DomainFavicon';
import { SpamSenderAvatar } from './SpamSenderAvatar';
import { canonicalSystemPath } from '@/lib/mail/mailbox-aliases';
import { InviteRsvpChip, hasCalendarAttachment } from './InviteRsvpChip';
import { OtpChip } from '@/components/common/otp-card';
import { detectOtp } from '@/lib/mail/otp-detector';

import { GetAllMailsPayload } from '@/lib/types/mail.interface';
import { isThreadUnread, threadCountLabel } from '@/lib/mail/thread-row';
import type { MailActionRequest } from '@/lib/mail/mail-actions';
import { CustomEventKey, useCustomEvent } from '@/hooks/use-custom-event';
import { useSettingsStore } from '@/store/settings';
import { useInboxLayout } from '@/hooks/use-inbox-layout';
import { useInboxCategoryMode } from '@/hooks/use-inbox-category-mode';
import { CategoryChip } from './CategoryChip';
import { PriorityMark } from './PriorityMark';
import { canUnsubscribe } from '@/lib/mail/mail-categories';
import { cleanPreview, fullDate, labelsOf, rowDate, senderLabel } from '@/lib/mail/row-display';
import { folderTint } from '@/lib/mail/folder-menu';
import { readSwipeSettings, swipeEffect, SWIPE_TONES, type SwipeAction, type SwipeSettings } from '@/lib/mail/swipe-actions';
import { useRowSwipe } from './use-row-swipe';
import { useOwnAvatar } from '@/hooks/use-own-avatar';
import { isFromAddress } from '@/lib/mail/header-fields';

/** The icon under a row sliding to run this swipe action. */
const SWIPE_ICONS: Record<SwipeAction, React.ElementType | null> = {
    archive: Archive,
    delete: Trash2,
    read: MailOpen,
    star: Star,
    pin: Pin,
    important: Flag,
    snooze: Clock,
    move: FolderInput,
    spam: ShieldAlert,
    none: null,
}

/** Strip HTML tags and decode entities to plain text */
/** How many messages the conversation holds, next to the sender: a small pill that reads in light and dark. */
function ThreadCountBadge({ count }: { count: number }) {
    return (
        <span
            className="ml-1.5 inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full border border-border bg-muted px-1.5 align-middle text-[11px] font-semibold leading-none tabular-nums text-foreground/80"
            aria-label={`${count} messages`}
            title={`${count} messages in this conversation`}
        >
            {count}
        </span>
    )
}

function stripHtml(html: string): string {
    if (!html) return ""
    // Remove HTML tags
    const text = html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
    // Collapse whitespace
    return text.replace(/\s+/g, " ").trim()
}

/** Hover action button */
/** A row action. `active`: the state it toggles is on (starred, important, unread), shown as a filled icon in `activeClass`. */
const ActionBtn = React.memo(({ icon: Icon, hoverColor, onClick, label, active = false, activeClass, fillOpacity = 1 }: {
    icon: React.ElementType; hoverColor: string; onClick: (e: React.MouseEvent) => void; label: string
    active?: boolean; activeClass?: string
    /** How solid the fill is when active (below 1 keeps inner lines, like the envelope's flap, visible). */
    fillOpacity?: number
}) => (
    <button
        type="button"
        title={label}
        aria-label={label}
        aria-pressed={activeClass ? active : undefined}
        className={cn(
            "p-1.5 rounded-md transition-all duration-150",
            "text-muted-foreground hover:bg-accent",
            hoverColor,
            active && activeClass
        )}
        onClick={onClick}
    >
        <Icon size={16} strokeWidth={1.8} fill={active ? "currentColor" : "none"} fillOpacity={active ? fillOpacity : undefined} />
    </button>
))
ActionBtn.displayName = "ActionBtn"

/** The user's labels on a row: up to `max` chips in their color, then "+n". */
const LabelChips = React.memo(({ labels, max, className }: {
    labels: { path: string; title: string; color?: string | null }[]; max: number; className?: string
}) => {
    if (labels.length === 0) return null
    const shown = labels.slice(0, max)
    const rest = labels.length - shown.length
    return (
        <span className={cn("hidden min-[420px]:flex shrink-0 items-center gap-1", className)}>
            {shown.map((l) => {
                const tint = folderTint(l.color)
                return (
                    <span
                        key={l.path}
                        title={l.title}
                        className="inline-flex h-5 max-w-[7rem] items-center gap-1 rounded-md border border-border/60 px-1.5 text-[10px] font-medium text-muted-foreground"
                    >
                        <span className="size-1.5 shrink-0 rounded-full bg-muted-foreground/50" style={tint ? { backgroundColor: tint } : undefined} />
                        <span className="truncate">{l.title}</span>
                    </span>
                )
            })}
            {rest > 0 && <span className="text-[10px] text-muted-foreground/70">+{rest}</span>}
        </span>
    )
})
LabelChips.displayName = "LabelChips"

/** Newsletters (List-Unsubscribe): unsubscribe from the row, asked first. */
const UnsubscribeChip = React.memo(({ onClick, className }: { onClick: (e: React.MouseEvent) => void; className?: string }) => (
    <button
        type="button"
        onClick={onClick}
        className={cn(
            "inline-flex h-5 shrink-0 items-center rounded-md border border-border/60 px-1.5 text-[10px] font-medium text-muted-foreground",
            "transition-colors hover:border-foreground/30 hover:text-foreground",
            className,
        )}
    >
        Unsubscribe
    </button>
))
UnsubscribeChip.displayName = "UnsubscribeChip"

export const MailCard = React.memo(({ item }: { item: GetAllMailsPayload }) => {
    const router = useRouter()
    const params = useParams()
    const setSelectedMail = useMailStore((state) => state.setSelectedMail)
    const [hovered, setHovered] = React.useState(false)
    // Subscribe to booleans only — subscribing to the whole `checkedItems` array
    // re-rendered EVERY row whenever any single row was checked/unchecked.
    const isChecked = useMailStore((state) => state.checkedItems.includes(item.message_id))
    const anyChecked = useMailStore((state) => state.checkedItems.length > 0)
    const setCheckedItems = useMailStore((state) => state.setCheckedItems)
    const { emit } = useCustomEvent(CustomEventKey.MailEvents)
    const showFavicon = useSettingsStore((s) => s.settings?.email_privacy?.show_sender_favicon ?? false)
    const density = useSettingsStore((s) => s.settings?.personalization?.density)
        || (typeof window !== "undefined" ? (localStorage.getItem("airsend_density") as "comfortable" | "compact") : null)
        || "comfortable"
    const isCompact = density === "compact"
    const inboxLayout = useInboxLayout()
    const isCurrentMessage = params?.message_id === item.message_id

    // The API sends these fields in plain text
    const decryptedFromEmail = item.from_email ?? ""
    const decryptedSubject = item?.subject ?? ""
    const decryptedPlainText = item?.plain_text ?? ""
    // Without links, markup leftovers and dashed rules: reads as a sentence (row-display.cleanPreview)
    const previewText = React.useMemo(() => cleanPreview(stripHtml(decryptedPlainText)), [decryptedPlainText])
    // The row is the conversation: unread while any of its mails is, with how many mails it has
    const unread = isThreadUnread(item)
    const threadCount = threadCountLabel(item)
    const otp = React.useMemo(() => {
        return detectOtp(decryptedSubject, decryptedPlainText, null, decryptedFromEmail);
    }, [decryptedSubject, decryptedPlainText, decryptedFromEmail])

    // Determine if current user sent this mail:
    // receipient = current user's email; from_email = actual sender
    // If decrypted from_email contains receipient → I sent it → show recipients
    const isSentByMe = React.useMemo(() => {
        if (!item.receipient || !decryptedFromEmail) return false
        return decryptedFromEmail.toLowerCase().includes(item.receipient.toLowerCase())
    }, [decryptedFromEmail, item.receipient])
    // In Spam (Junk…), by the row's own folder or the list on screen
    const inSpam = canonicalSystemPath(item.folder) === "spam" || canonicalSystemPath(params?.folder as string) === "spam"

    // For received mail: show sender (from_email)
    // For sent mail: show first recipient
    const displayName = React.useMemo(() => {
        if (isSentByMe) {
            const firstRecipient = item.receipients?.[0] ?? ""
            if (!firstRecipient) return "(no recipient)"
            return filterNameAndEmail(firstRecipient, firstRecipient)
        }
        return filterNameAndEmail(decryptedFromEmail, decryptedFromEmail)
    }, [isSentByMe, decryptedFromEmail, item.receipients])

    // The row shows the name only ("Windscribe"); the full "Name <address>" is the tooltip
    const senderText = React.useMemo(() => senderLabel(displayName), [displayName])
    const avatarInitials = React.useMemo(() => formattedName(displayName), [displayName])
    const avatarColor = React.useMemo(() => getAvatarColor(displayName), [displayName])
    // The account's own mail (from its address) shows its profile picture, when it has one
    const own = useOwnAvatar()
    const ownPicture = own.url && isFromAddress(decryptedFromEmail, own.email) ? own.url : undefined

    const attachments = React.useMemo(() => {
        if (Array.isArray(item.hasAttachment)) return item.hasAttachment
        return []
    }, [item.hasAttachment])
    const isInvite = React.useMemo(() => hasCalendarAttachment(attachments), [attachments])
    // Inbox category as a chip on the row, when the user shows categories as chips (folders_settings.inbox_categories)
    const showCategoryChip = useInboxCategoryMode() === "chips"
    const unsubscribable = canUnsubscribe(item.tags)
    // The user's labels on this mail, as chips (at most two, then "+n")
    const allLabels = useMailStore((state) => state.all_labels)
    const rowLabels = React.useMemo(() => labelsOf(item.tags, allLabels as any), [item.tags, allLabels])
    const when = item?.timestamp || item?.created_at
    const shortDate = React.useMemo(() => rowDate(when), [when])
    const longDate = React.useMemo(() => fullDate(when), [when])

    const handleCheckChange = useCallback(
        (id: string, checked: boolean) => {
            const current = useMailStore.getState().checkedItems
            setCheckedItems(checked
                ? (current.includes(id) ? current : [...current, id])
                : current.filter((x) => x !== id)
            )
        },
        [setCheckedItems]
    )

    // Swipe right / left (touch): the actions the user picked in Settings, Appearance (lib/mail/swipe-actions)
    const storedSwipe = useSettingsStore((s) => s.settings?.personalization?.swipe_actions)
    const swipeSettings = React.useMemo(() => readSwipeSettings(storedSwipe), [storedSwipe])
    const swipeEnabled = React.useMemo(
        () => ({ right: swipeSettings.right !== "none", left: swipeSettings.left !== "none" }),
        [swipeSettings],
    )
    const swipeRow = { unread, is_starred: item.is_starred, is_pinned: item.is_pinned, is_important: item.is_important }
    const onSwipe = useCallback((direction: keyof SwipeSettings) => {
        const effect = swipeEffect(swipeSettings[direction], swipeRow)
        if (effect) emit({ action: effect.action, message_id: [item.message_id] })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [swipeSettings, emit, item.message_id, unread, item.is_starred, item.is_pinned, item.is_important])
    const swipe = useRowSwipe(swipeEnabled, onSwipe)
    const swipeShown = swipe.dx === 0 ? null : swipeSettings[swipe.dx > 0 ? "right" : "left"]
    const SwipeIcon = swipeShown ? SWIPE_ICONS[swipeShown] : null

    const handleClick = useCallback(async () => {
        // The end of a swipe, not a tap on the row
        if (swipe.consumeClick()) return
        // The copy in the mailbox on screen (a shared mailbox's rows are not the account's own); else the row itself
        const data = await airsendDB.getMailIn(useMailStore.getState().activeSharedMailbox, item.message_id) as any | null
        setSelectedMail(data ?? item)
        if (inboxLayout === "row" || (typeof window !== "undefined" && window.innerWidth < 768)) {
            router.push(`/v2/u/mail/${params?.folder}/${item.message_id}`)
        } else {
            // In Column Split mode on desktop, update URL shallowly to keep list and detail side-by-side
            window.history.replaceState(null, "", `/v2/u/mail/${params?.folder}/${item.message_id}`)
        }
    }, [item.message_id, params?.folder, router, setSelectedMail, inboxLayout, swipe.consumeClick])

    const handleAction = useCallback(
        (action: string) => (e: React.MouseEvent) => {
            e.stopPropagation()
            emit({ action, message_id: [item.message_id] })
        },
        [emit, item.message_id]
    )

    /** Right-click menu actions, with all their fields (folder_path, label, until) */
    const handleContextAction = useCallback((request: MailActionRequest) => emit(request), [emit])

    return (
        <EmailContextMenu item={item} onAction={handleContextAction}>
            <div className="relative overflow-hidden">
            {/* Under the row as it slides: the action letting go runs */}
            {swipeShown && (
                <div
                    aria-hidden
                    className={cn(
                        "absolute inset-0 flex items-center gap-2 px-5 text-sm font-medium",
                        SWIPE_TONES[swipeShown],
                        swipe.dx > 0 ? "justify-start" : "justify-end",
                    )}
                >
                    {SwipeIcon && <SwipeIcon className="size-5" />}
                    <span>{swipeEffect(swipeShown, swipeRow)?.label}</span>
                </div>
            )}
            <div
                {...swipe.handlers}
                style={{
                    transform: swipe.dx ? `translateX(${swipe.dx}px)` : undefined,
                    transition: swipe.dragging ? "none" : `transform ${swipe.settleMs}ms ease-out`,
                    touchAction: "pan-y",
                }}
                onClick={handleClick}
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                className={cn(
                    "group relative border-b border-border/40 cursor-pointer",
                    "transition-colors duration-100 ease-out",
                    // Plainly visible under the pointer, in light and dark
                    "hover:bg-accent dark:hover:bg-white/[0.08] hover:shadow-[inset_3px_0_0_hsl(var(--primary)/0.55)]",
                    isChecked && "bg-blue-500/5 dark:bg-blue-500/10",
                    isCurrentMessage && "bg-primary/10 dark:bg-primary/15 border-l-2 border-l-primary",
                    unread && "bg-background dark:bg-neutral-900/80",
                    !unread && "bg-transparent",
                    // Opaque while it slides, so the action's color shows only beside it
                    swipe.dx !== 0 && "bg-background dark:bg-background",
                )}
            >
                <div className={cn("flex items-center px-4 transition-all duration-150", isCompact ? "gap-2.5 py-1" : "gap-3 py-2")}>
                    {/* Checkbox / Avatar column */}
                    <div className="relative flex-shrink-0">
                        <div className={cn(
                            "transition-all duration-150",
                            (hovered || anyChecked) ? "opacity-0 scale-75" : "opacity-100 scale-100"
                        )}>
                            {/* Mail in Spam: the warning avatar, never the sender's logo */}
                            {inSpam && !isSentByMe ? (
                                <SpamSenderAvatar className={isCompact ? "h-6 w-6" : "h-8 w-8"} />
                            ) : ownPicture ? (
                                <Avatar className={cn(isCompact ? "h-6 w-6" : "h-8 w-8", "transition-all")}>
                                    <AvatarImage src={ownPicture} alt="You" className="object-cover" />
                                    <AvatarFallback className={cn(isCompact ? "text-[10px]" : "text-xs", "font-semibold", avatarColor)}>
                                        {avatarInitials}
                                    </AvatarFallback>
                                </Avatar>
                            ) : showFavicon && !isSentByMe ? (
                                <DomainFavicon
                                    email={decryptedFromEmail}
                                    initials={avatarInitials}
                                    colorClass={avatarColor}
                                    isSpam={inSpam}
                                    className={isCompact ? "h-6 w-6" : "h-8 w-8"}
                                />
                            ) : (
                                <Avatar className={cn(isCompact ? "h-6 w-6" : "h-8 w-8", "transition-all")}>
                                    <AvatarFallback className={cn(isCompact ? "text-[10px]" : "text-xs", "font-semibold", avatarColor)}>
                                        {avatarInitials}
                                    </AvatarFallback>
                                </Avatar>
                            )}
                        </div>
                        {(hovered || anyChecked) && (
                            <div className="absolute inset-0 flex items-center justify-center">
                                <Checkbox
                                    className={cn(isCompact ? "h-4 w-4" : "h-5 w-5", "rounded-md border-muted-foreground/30 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 transition-all duration-150")}
                                    checked={isChecked}
                                    onClick={(e) => e.stopPropagation()}
                                    onCheckedChange={(v) => handleCheckChange(item.message_id, !!v)}
                                />
                            </div>
                        )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                        {/* ── Mobile: stacked rows (<640px) ── */}
                        <div className="flex flex-col gap-0.5 sm:hidden">
                            {/* Row 1: sender + timestamp */}
                            <div className="flex items-center justify-between gap-2">
                                <div className="relative flex items-center min-w-0">
                                    {unread && (
                                        <span className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-blue-500" />
                                    )}
                                    <span title={displayName} className={cn(
                                        "text-sm truncate",
                                        unread ? "font-semibold text-foreground" : "font-normal text-foreground/80"
                                    )}>
                                        {isSentByMe ? (
                                            <>
                                                <span className="text-muted-foreground">To: </span>
                                                {senderText}
                                                {(item.receipients?.length ?? 0) > 1 && (
                                                    <span className="text-muted-foreground ml-1">+{item.receipients!.length - 1}</span>
                                                )}
                                            </>
                                        ) : senderText}
                                        {threadCount && <ThreadCountBadge count={threadCount} />}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                    <MailStatusIndicators item={item} />
                                    <span className={cn(
                                        "text-xs whitespace-nowrap",
                                        hovered ? "opacity-0" : "opacity-100",
                                        unread ? "text-blue-500 font-medium" : "text-muted-foreground"
                                    )}>
                                        <span title={longDate}>{shortDate}</span>
                                    </span>
                                </div>
                            </div>
                            {/* Row 2: subject */}
                            <p className={cn(
                                "text-sm truncate",
                                unread ? "text-foreground font-semibold" : "text-foreground/80"
                            )}>
                                <PriorityMark priority={item.priority} className="mr-1 align-[-2px]" />
                                {decryptedSubject}
                            </p>
                            {/* Row 3: preview + attachments */}
                            <div className="flex items-center gap-2">
                                <p className="text-xs text-muted-foreground truncate flex-1 min-w-0 leading-relaxed">
                                    {previewText}
                                </p>
                                {showCategoryChip && <CategoryChip tags={item.tags} />}
                                <LabelChips labels={rowLabels} max={1} />
                                {unsubscribable && <UnsubscribeChip onClick={handleAction("unsubscribe")} />}
                                {isInvite && <InviteRsvpChip messageId={item.message_id} />}
                                {otp && <OtpChip code={otp.code} />}
                                {(attachments.length > 0 || item.has_attachments) && (
                                    <Badge variant="secondary" className="flex-shrink-0 gap-1 text-[10px] font-normal px-1.5 py-0 h-5 rounded-md bg-muted text-muted-foreground">
                                        <RiAttachment2 className="w-3 h-3" />
                                        {attachments.length > 0 && <span>{attachments.length}</span>}
                                    </Badge>
                                )}
                            </div>
                        </div>

                        {/* ── Desktop: single-line (sender | subject | preview | meta) ── */}
                        <div className="hidden sm:flex items-center min-w-0">
                            {/* Sender — fixed width, always visible */}
                            <div className={cn("flex-shrink-0 relative flex items-center pr-3", isCompact ? "w-[160px] lg:w-[190px]" : "w-[180px] lg:w-[220px]")}>
                                {unread && (
                                    <span className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-blue-500" />
                                )}
                                <span title={displayName} className={cn(
                                    isCompact ? "text-xs" : "text-sm",
                                    "truncate",
                                    unread ? "font-semibold text-foreground" : "font-normal text-foreground/80"
                                )}>
                                    {isSentByMe ? (
                                        <>
                                            <span className="text-muted-foreground">To: </span>
                                            {senderText}
                                            {(item.receipients?.length ?? 0) > 1 && (
                                                <span className="text-muted-foreground ml-1">+{item.receipients!.length - 1}</span>
                                            )}
                                        </>
                                    ) : senderText}
                                    {threadCount && <ThreadCountBadge count={threadCount} />}
                                </span>
                            </div>

                            {/* Subject + Preview — fills remaining space, truncates */}
                            <div className="flex-1 min-w-0 flex items-center">
                                <PriorityMark priority={item.priority} className="mr-1" />
                                <span className={cn(
                                    isCompact ? "text-xs" : "text-sm",
                                    "truncate flex-shrink min-w-0",
                                    unread ? "text-foreground font-semibold" : "text-foreground/80"
                                )}>
                                    {decryptedSubject}
                                </span>
                                {previewText && (
                                    <span className="truncate flex-shrink min-w-0 ml-1.5">
                                        <span className="text-muted-foreground/60">&mdash;&nbsp;</span>
                                        <span className="text-xs text-muted-foreground">{previewText}</span>
                                    </span>
                                )}
                                {showCategoryChip && <CategoryChip tags={item.tags} className="ml-2" />}
                                <LabelChips labels={rowLabels} max={2} className="ml-2" />
                                {unsubscribable && <UnsubscribeChip onClick={handleAction("unsubscribe")} className="ml-2" />}
                                {isInvite && <InviteRsvpChip messageId={item.message_id} className="ml-2" />}
                                {otp && <OtpChip code={otp.code} className="ml-2" />}
                            </div>

                            {/* Right: attachments + indicators + timestamp */}
                            <div className="flex items-center gap-2 flex-shrink-0 pl-3">
                                {(attachments.length > 0 || item.has_attachments) && (
                                    <Badge variant="secondary" className="gap-1 text-[10px] font-normal px-1.5 py-0 h-5 rounded-md bg-muted text-muted-foreground">
                                        <RiAttachment2 className="w-3 h-3" />
                                        {attachments.length > 0 && <span>{attachments.length}</span>}
                                    </Badge>
                                )}
                                <MailStatusIndicators item={item} />
                                <span className={cn(
                                    "text-xs whitespace-nowrap transition-opacity duration-150",
                                    hovered ? "opacity-0" : "opacity-100",
                                    unread ? "text-blue-500 font-medium" : "text-muted-foreground"
                                )}>
                                    <span title={longDate}>{shortDate}</span>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Gmail-style hover action overlay — floats on the right side of the card */}
                {hovered && (
                    <div
                        className={cn(
                            "absolute right-2 top-1/2 -translate-y-1/2 z-10",
                            "flex items-center gap-0.5 px-1.5 py-1 rounded-lg",
                            "bg-background/95 dark:bg-neutral-900/95 backdrop-blur-sm",
                            "border border-border/60 shadow-sm",
                            "animate-in fade-in slide-in-from-right-2 duration-150"
                        )}
                    >
                        {/* Star is the IMAP flag (\Flagged: "Flag" in Outlook and Thunderbird); Important is the $Important
                            keyword. Named as such, so the two match what mail apps show. */}
                        {/* Filled when on: starred, important, unread (the state each one toggles) */}
                        <ActionBtn
                            icon={Star}
                            label={item.is_starred ? "Unstar" : "Star (flagged in mail apps)"}
                            hoverColor="hover:text-yellow-500"
                            active={!!item.is_starred}
                            activeClass="text-yellow-500"
                            onClick={handleAction(item.is_starred ? "unstar" : "star")}
                        />
                        <ActionBtn
                            icon={Flag}
                            label={item.is_important ? "Not important" : "Mark as important"}
                            hoverColor="hover:text-blue-500"
                            active={!!item.is_important}
                            activeClass="text-blue-500"
                            onClick={handleAction(item.is_important ? "unimportance" : "importance")}
                        />
                        <ActionBtn
                            icon={unread ? Mail : MailOpen}
                            label={unread ? "Mark as read" : "Mark as unread"}
                            hoverColor="hover:text-foreground"
                            active={unread}
                            activeClass="text-foreground"
                            fillOpacity={0.3}
                            onClick={handleAction(unread ? "mark_as_read" : "mark_as_unread")}
                        />
                        <ActionBtn icon={Clock} label="Snooze" hoverColor="hover:text-violet-500" onClick={handleAction("snooze")} />
                        <ActionBtn icon={Archive} label="Archive" hoverColor="hover:text-emerald-500" onClick={handleAction("archive")} />
                        <ActionBtn icon={Trash2} label="Delete" hoverColor="hover:text-red-500" onClick={handleAction("delete")} />
                    </div>
                )}
            </div>
            </div>
        </EmailContextMenu>
    )
})

MailCard.displayName = 'MailCard'

