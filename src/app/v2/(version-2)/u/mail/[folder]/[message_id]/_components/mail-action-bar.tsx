"use client";

// ============================================================================
// The opened message's actions, beside the sender: as many of the menu's
// entries as fit on the bar, the rest in the "more" (⋮) menu. On a phone only
// the ⋮ menu shows. What fits is measured from the bar's own width, so a
// narrow reading pane (column layout) shows fewer than a full-width one.
// With a conversation open, its actions act on the whole conversation (and say
// so); each message's own toolbar (message-toolbar) acts on that message alone.
// ============================================================================

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, MoreVertical } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import type { GetAllMailsPayload } from "@/lib/types/mail.interface";
import { canonicalMailboxPath } from "@/lib/mail/mailbox-aliases";
import { useInboxCategoryMode } from "@/hooks/use-inbox-category-mode";
import {
    buildMailMenu,
    useMailLabels,
    useMoveTargets,
    type MailMenuEntry,
    type MailMenuRequest,
} from "../../_components/mail-menu-items";
import { MailDropdown } from "./menu-dropdown";

/** Which entries go on the bar first, when there's room. Only one of each pair is ever in the menu. */
const BAR_ORDER = [
    "reply",
    "reply_all",
    "forward",
    "archive",
    "unarchive",
    "delete",
    "read",
    "snooze",
    "unsnooze",
    "move",
    "star",
    "report_spam",
    "unspam",
    "restore",
    "labels",
    "pin",
    "importance",
    "print",
];

/** Writing from the mailbox: a shared mailbox needs "send as" */
const SEND_KEYS = new Set(["reply", "reply_all", "forward"]);
/** Shown whatever the shared mailbox role */
const VIEW_KEYS = new Set(["print"]);

/** h-8 button + gap-0.5 */
const SLOT = 34;

type BarEntry = Exclude<MailMenuEntry, { type: "separator" }>;

/**
 * The names the bar's entries take when the opened mail has a conversation: these act on all of it (the server
 * applies them to every message of the conversation, each in its own folder). Reply, print and the like stay the
 * opened message's.
 */
const CONVERSATION_LABELS: Record<string, (label: string) => string> = {
    delete: (l) => (l === "Delete forever" ? "Delete conversation forever" : "Delete conversation"),
    archive: () => "Archive conversation",
    unarchive: () => "Move conversation to inbox",
    move: () => "Move conversation to",
    report_spam: () => "Report conversation as spam",
    unspam: () => "Conversation not spam",
    restore: () => "Restore conversation",
    read: (l) => (l === "Mark as unread" ? "Mark conversation as unread" : "Mark conversation as read"),
    star: (l) => (l === "Unstar" ? "Unstar conversation" : "Star conversation"),
    importance: (l) => (l === "Not important" ? "Conversation not important" : "Mark conversation as important"),
    pin: (l) => (l === "Unpin" ? "Unpin conversation" : "Pin conversation"),
    snooze: () => "Snooze conversation",
    unsnooze: () => "Unsnooze conversation",
    mute: (l) => (l === "Unmute" ? "Unmute conversation" : "Mute conversation"),
};

function asConversation(entries: MailMenuEntry[]): MailMenuEntry[] {
    return entries.map((e) => (e.type !== "separator" && CONVERSATION_LABELS[e.key] ? { ...e, label: CONVERSATION_LABELS[e.key](e.label) } : e));
}

export function MailActionBar({
    mail,
    folder,
    canSendAs,
    canManage,
    onAction,
    extra,
    conversation = false,
}: {
    mail: GetAllMailsPayload;
    /** Folder on screen (canonical path) */
    folder: string;
    canSendAs: boolean;
    canManage: boolean;
    onAction: (request: MailMenuRequest) => void;
    /** One more button, before the ⋮ menu (e.g. "Remind me if no reply" on mail in Sent); it takes a slot. */
    extra?: React.ReactNode;
    /** The opened mail has a conversation of more than one message: the bar's actions say they act on all of it */
    conversation?: boolean;
}) {
    const isMobile = useIsMobile();
    const moveTargets = useMoveTargets();
    const labels = useMailLabels();
    const categoryMode = useInboxCategoryMode();
    const entries = useMemo(() => {
        const all = buildMailMenu({ mail, folder, moveTargets, labels, categories: categoryMode !== "off" });
        return conversation ? asConversation(all) : all;
    }, [mail, folder, moveTargets, labels, categoryMode, conversation]);

    // The bar's width, less the ⋮ button, in button slots
    const barRef = useRef<HTMLDivElement>(null);
    const hasExtra = !!extra;
    const [slots, setSlots] = useState(0);
    useEffect(() => {
        const el = barRef.current;
        if (!el) return;
        const measure = () => setSlots(Math.max(0, Math.floor((el.clientWidth - SLOT * (hasExtra ? 2 : 1)) / SLOT)));
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [hasExtra]);

    const candidates = useMemo(() => {
        const byKey = new Map(entries.filter((e): e is BarEntry => e.type !== "separator").map((e) => [e.key, e]));
        return BAR_ORDER.map((key) => byKey.get(key)).filter((e): e is BarEntry => {
            if (!e) return false;
            if (SEND_KEYS.has(e.key)) return canSendAs;
            if (VIEW_KEYS.has(e.key)) return true;
            return canManage;
        });
    }, [entries, canSendAs, canManage]);

    const shown = useMemo(() => (isMobile ? [] : candidates.slice(0, slots)), [isMobile, candidates, slots]);
    // What is on the bar leaves the ⋮ menu
    const onBar = useMemo(() => new Set(shown.map((e) => e.key)), [shown]);

    // Deleting from Trash is for good: ask first
    const [confirmForever, setConfirmForever] = useState(false);
    const deletesForever = canonicalMailboxPath(folder).toLowerCase() === "deleted";
    const run = (request: MailMenuRequest) => {
        if (request.action === "delete" && deletesForever) setConfirmForever(true);
        else onAction(request);
    };

    return (
        <div ref={barRef} className="flex min-w-8 flex-1 items-center justify-end gap-0.5 overflow-hidden">
            {shown.map((entry) =>
                entry.type === "sub" ? (
                    <DropdownMenu key={entry.key}>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0">
                                        <entry.icon className="h-4 w-4" />
                                        <span className="sr-only">{entry.label}</span>
                                    </Button>
                                </DropdownMenuTrigger>
                            </TooltipTrigger>
                            <TooltipContent>{entry.label}</TooltipContent>
                        </Tooltip>
                        <DropdownMenuContent align="end" className="w-48 max-h-72 overflow-y-auto">
                            {entry.items.map((sub) => (
                                <DropdownMenuItem key={sub.key} className="gap-2 text-xs" onClick={() => run(sub.request)}>
                                    <span className="flex-1 truncate">{sub.label}</span>
                                    {sub.checked && <Check className="h-3.5 w-3.5 text-primary" />}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                ) : (
                    <Tooltip key={entry.key}>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className={cn(
                                    "h-8 w-8 flex-shrink-0",
                                    entry.danger && "hover:text-destructive"
                                )}
                                onClick={() => run(entry.request)}
                            >
                                <entry.icon className={cn("h-4 w-4", entry.active && entry.activeColor)} />
                                <span className="sr-only">{entry.label}</span>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                            {entry.label}
                            {entry.shortcut && <span className="ml-2 text-muted-foreground">{entry.shortcut}</span>}
                        </TooltipContent>
                    </Tooltip>
                )
            )}

            {extra}

            <MailDropdown mail={mail} folder={folder} hiddenKeys={onBar} entries={entries} onAction={run}>
                <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0">
                    <MoreVertical className="h-4 w-4" />
                    <span className="sr-only">{conversation ? "More actions for this conversation" : "More"}</span>
                </Button>
            </MailDropdown>

            <AlertDialog open={confirmForever} onOpenChange={setConfirmForever}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{conversation ? "Delete conversation forever?" : "Delete forever?"}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {conversation
                                ? "Every message of this conversation in Trash will be permanently deleted. This cannot be undone."
                                : "This mail will be permanently deleted. This cannot be undone."}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-500 hover:bg-red-600 text-white"
                            onClick={() => onAction({ action: "delete" })}
                        >
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
