"use client";

import React, { useMemo } from "react";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuSub,
    DropdownMenuSubTrigger,
    DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import type { GetAllMailsPayload } from "@/lib/types/mail.interface";
import { buildMailMenu, useMailLabels, useMoveTargets, type MailMenuEntry, type MailMenuRequest } from "../../_components/mail-menu-items";
import { useInboxCategoryMode } from "@/hooks/use-inbox-category-mode";

/** The opened message's "more" menu (the same entries as the list's right-click menu), or one message's in a conversation. */
export function MailDropdown({
    children,
    mail,
    folder,
    onAction,
    hiddenKeys,
    entries: given,
}: {
    children: React.ReactNode;
    mail: GetAllMailsPayload;
    /** Folder on screen (canonical path) */
    folder: string;
    onAction: (request: MailMenuRequest) => void;
    /** Entries left out, as they are already on the action bar */
    hiddenKeys?: Set<string>;
    /** The menu as the caller built it (one message's, the conversation's); else the opened mail's full menu */
    entries?: MailMenuEntry[];
}) {
    const moveTargets = useMoveTargets();
    const labels = useMailLabels();
    const categoryMode = useInboxCategoryMode();
    const entries = useMemo(() => {
        const all = given ?? buildMailMenu({ mail, folder, moveTargets, labels, categories: categoryMode !== "off" });
        if (!hiddenKeys?.size) return all;
        // Without the hidden entries, a separator is kept only between two groups that still have entries
        const kept: MailMenuEntry[] = [];
        for (const e of all) {
            if (e.type === "separator") {
                if (kept.length && kept[kept.length - 1].type !== "separator") kept.push(e);
            } else if (!hiddenKeys.has(e.key)) {
                kept.push(e);
            }
        }
        if (kept[kept.length - 1]?.type === "separator") kept.pop();
        return kept;
    }, [given, mail, folder, moveTargets, labels, categoryMode, hiddenKeys]);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end">
                {entries.map((entry) => {
                    if (entry.type === "separator") return <DropdownMenuSeparator key={entry.key} />;
                    if (entry.type === "sub") {
                        return (
                            <DropdownMenuSub key={entry.key}>
                                <DropdownMenuSubTrigger className="gap-2 text-xs">
                                    <entry.icon className="h-3.5 w-3.5" /> {entry.label}
                                </DropdownMenuSubTrigger>
                                <DropdownMenuSubContent className="w-44 max-h-60 overflow-y-auto">
                                    {entry.items.map((sub) => (
                                        <DropdownMenuItem
                                            key={sub.key}
                                            className="gap-2 text-xs"
                                            onClick={() => onAction(sub.request)}
                                        >
                                            <span className="flex-1 truncate">{sub.label}</span>
                                            {sub.checked && <Check className="h-3.5 w-3.5 text-primary" />}
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuSubContent>
                            </DropdownMenuSub>
                        );
                    }
                    return (
                        <React.Fragment key={entry.key}>
                            <DropdownMenuItem
                                onClick={() => onAction(entry.request)}
                                className={cn("gap-2 text-xs", entry.danger && "text-destructive focus:text-destructive")}
                            >
                                <entry.icon className={cn("h-3.5 w-3.5", entry.active && entry.activeColor)} /> {entry.label}
                                {entry.shortcut && <DropdownMenuShortcut>{entry.shortcut}</DropdownMenuShortcut>}
                            </DropdownMenuItem>
                        </React.Fragment>
                    );
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
