"use client";

// ============================================================================
// One message's own actions in the conversation view, on its header row:
// delete, move, archive, spam / not spam, read / unread, star and flag as
// buttons, as many as fit, the rest (and reply, labels, print…) in its ⋮ menu.
// Each acts on that message alone, in its own folder (a reply you sent is in
// Sent): PATCH /update-mail-event with whole_thread: false. The top bar acts on
// the whole conversation.
// ============================================================================

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, MoreVertical } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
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
import { cn } from "@/lib/utils";
import type { GetAllMailsPayload } from "@/lib/types/mail.interface";
import { canonicalMailboxPath, canonicalSystemPath } from "@/lib/mail/mailbox-aliases";
import { removesMail, runMailAction } from "@/lib/mail/mail-actions";
import { useMailStore } from "@/store/mails";
import { buildMailMenu, useMailLabels, useMoveTargets, type MailMenuEntry, type MailMenuRequest } from "../../_components/mail-menu-items";
import { MailDropdown } from "./menu-dropdown";

/**
 * The buttons a message always shows on its row, in this order while they fit: answering it, and starring or marking
 * it important. Everything else (archive, delete, move, spam, read, labels...) is in its ⋮ menu.
 */
const TOOLBAR_ORDER = ["reply", "reply_all", "forward", "star", "importance"];

/** The rest of a message's own actions, offered in its ⋮ menu */
const MENU_ONLY = ["archive", "unarchive", "delete", "move", "report_spam", "unspam", "restore", "read"];

/**
 * What a single message's menu offers: its toolbar's actions, and the ones that make sense for one message.
 * Pin, snooze, mute and the inbox category are the conversation's (its list row), so they stay on the top bar.
 */
const MESSAGE_KEYS = new Set([
    ...TOOLBAR_ORDER,
    ...MENU_ONLY,
    "labels",
    "unsubscribe",
    "add_to_tasks",
    "block",
    "create_rule",
    "print",
    "view_source",
    "download_eml",
]);

/** Not for your own sent mail: reporting, blocking or unsubscribing from yourself */
const NOT_FOR_SENT = new Set(["report_spam", "block", "unsubscribe"]);

/** Writing from the mailbox: a shared mailbox needs "send as" */
const SEND_KEYS = new Set(["reply", "reply_all", "forward"]);
/** Shown whatever the shared mailbox role */
const VIEW_KEYS = new Set(["print", "view_source", "download_eml"]);

/** What an action changes on the message still shown */
const CHANGES: Record<string, Partial<GetAllMailsPayload>> = {
    star: { is_starred: true },
    unstar: { is_starred: false },
    importance: { is_important: true },
    unimportance: { is_important: false },
    mark_as_read: { is_read: true },
    mark_as_unread: { is_read: false },
};

/** h-8 button + gap-0.5 */
const SLOT = 34;

type BarEntry = Exclude<MailMenuEntry, { type: "separator" }>;

/** "Delete" → "Delete message": the button names say the action is this message's only. */
function messageLabel(entry: BarEntry): string {
    switch (entry.key) {
        case "delete":
            return entry.label === "Delete forever" ? "Delete message forever" : "Delete message";
        case "archive":
            return "Archive message";
        case "unarchive":
            return "Move message to inbox";
        case "move":
            return "Move message to";
        case "report_spam":
            return "Report message as spam";
        case "unspam":
            return "Message not spam";
        case "restore":
            return "Restore message";
        default:
            return entry.label;
    }
}

export function MessageToolbar({
    message,
    senderName,
    onRemoved,
    onChanged,
    className,
}: {
    message: GetAllMailsPayload;
    /** Who the message is from, for the buttons' accessible names */
    senderName: string;
    /** The message left its folder (deleted, moved, archived, spam…) */
    onRemoved: (message: GetAllMailsPayload) => void;
    /** A change to the message, which stays */
    onChanged: (message: GetAllMailsPayload, changes: Partial<GetAllMailsPayload>) => void;
    className?: string;
}) {
    const router = useRouter();
    const moveTargets = useMoveTargets();
    const labels = useMailLabels();
    const activeSharedMailbox = useMailStore((s) => s.activeSharedMailbox);
    const activeSharedRole = useMailStore((s) => s.activeSharedRole);
    const canManage = !activeSharedMailbox || activeSharedRole === "manage" || activeSharedRole === "send_as";
    const canSendAs = !activeSharedMailbox || activeSharedRole === "send_as";

    // The message's own folder: Trash, Spam and Sent under any of their names are one mailbox each
    const folder = canonicalMailboxPath(message.folder || "inbox");
    const deletesForever = folder.toLowerCase() === "deleted";
    const inSent = canonicalSystemPath(folder) === "sent";

    const entries = useMemo(() => {
        const allowed = (e: BarEntry) => {
            if (!MESSAGE_KEYS.has(e.key)) return false;
            if (inSent && NOT_FOR_SENT.has(e.key)) return false;
            if (SEND_KEYS.has(e.key)) return canSendAs;
            if (VIEW_KEYS.has(e.key)) return true;
            return canManage;
        };
        // No keyboard shortcut hints: shortcuts act on the conversation, not on one of its messages
        const kept: MailMenuEntry[] = [];
        for (const e of buildMailMenu({ mail: message, folder, moveTargets, labels })) {
            if (e.type === "separator") {
                if (kept.length && kept[kept.length - 1].type !== "separator") kept.push(e);
            } else if (allowed(e)) {
                kept.push(e.type === "item" ? { ...e, label: messageLabel(e), shortcut: undefined } : { ...e, label: messageLabel(e) });
            }
        }
        if (kept[kept.length - 1]?.type === "separator") kept.pop();
        return kept;
    }, [message, folder, inSent, moveTargets, labels, canManage, canSendAs]);

    // The toolbar's width, less the ⋮ button, in button slots
    const barRef = useRef<HTMLDivElement>(null);
    const [slots, setSlots] = useState(0);
    useEffect(() => {
        const el = barRef.current;
        if (!el) return;
        const measure = () => {
            const style = getComputedStyle(el);
            const inner = el.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
            setSlots(Math.max(0, Math.floor((inner - SLOT) / SLOT)));
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const candidates = useMemo(() => {
        const byKey = new Map(entries.filter((e): e is BarEntry => e.type !== "separator").map((e) => [e.key, e]));
        return TOOLBAR_ORDER.map((key) => byKey.get(key)).filter((e): e is BarEntry => !!e);
    }, [entries]);
    const shown = useMemo(() => candidates.slice(0, slots), [candidates, slots]);
    const onBar = useMemo(() => new Set(shown.map((e) => e.key)), [shown]);

    const [busy, setBusy] = useState(false);
    const [confirmForever, setConfirmForever] = useState(false);

    const act = async (request: MailMenuRequest) => {
        setBusy(true);
        try {
            const outcome = await runMailAction(
                { ...request, message_id: [message.message_id], whole_thread: false },
                folder,
                { navigate: router.push, mails: [message], onMoved: () => onRemoved(message) },
            );
            if (outcome !== "done") return;
            if (removesMail(request.action)) onRemoved(message);
            else if (CHANGES[request.action]) onChanged(message, CHANGES[request.action]);
            else if ((request.action === "add_label" || request.action === "remove_label") && request.label) {
                const tags = (message.tags ?? []).filter((t) => t !== request.label);
                onChanged(message, { tags: request.action === "add_label" ? [...tags, request.label] : tags });
            }
        } finally {
            setBusy(false);
        }
    };
    // Deleting from Trash is for good: ask first
    const run = (request: MailMenuRequest) => {
        if (busy) return;
        if (request.action === "delete" && deletesForever) setConfirmForever(true);
        else void act(request);
    };

    const of = `message from ${senderName}`;

    return (
        // Clicks here never reach the row, which opens and closes the message
        <div
            ref={barRef}
            role="group"
            aria-label={`Actions for this ${of}`}
            // As wide as every button needs, shrinking on a narrow pane (the rest go to ⋮); the sender keeps the other half
            style={{ width: (candidates.length + 1) * SLOT }}
            className={cn("box-content flex min-w-8 max-w-[45%] md:max-w-[55%] shrink items-center justify-end gap-0.5 overflow-hidden", className)}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
        >
            {shown.map((entry) =>
                entry.type === "sub" ? (
                    <DropdownMenu key={entry.key}>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <DropdownMenuTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        disabled={busy}
                                        aria-label={`${entry.label} (${of})`}
                                        className="h-8 w-8 flex-shrink-0 text-muted-foreground hover:text-foreground"
                                    >
                                        <entry.icon className="h-4 w-4" aria-hidden />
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
                                disabled={busy}
                                aria-label={`${entry.label} (${of})`}
                                aria-pressed={entry.active === undefined ? undefined : entry.active}
                                className={cn(
                                    "h-8 w-8 flex-shrink-0 text-muted-foreground hover:text-foreground",
                                    entry.danger && "hover:text-destructive"
                                )}
                                onClick={() => run(entry.request)}
                            >
                                <entry.icon className={cn("h-4 w-4", entry.active && entry.activeColor)} aria-hidden />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>{entry.label}</TooltipContent>
                    </Tooltip>
                )
            )}

            <MailDropdown mail={message} folder={folder} hiddenKeys={onBar} entries={entries} onAction={run}>
                <Button
                    variant="ghost"
                    size="icon"
                    disabled={busy}
                    aria-label={`More actions for this ${of}`}
                    className="h-8 w-8 flex-shrink-0 text-muted-foreground hover:text-foreground"
                >
                    <MoreVertical className="h-4 w-4" aria-hidden />
                </Button>
            </MailDropdown>

            <AlertDialog open={confirmForever} onOpenChange={setConfirmForever}>
                <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete this message forever?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This message will be permanently deleted. The rest of the conversation stays. This cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-500 hover:bg-red-600 text-white"
                            onClick={() => void act({ action: "delete" })}
                        >
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
