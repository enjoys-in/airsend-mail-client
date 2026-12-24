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
import { Check, ShieldBan } from "lucide-react";

import { cn } from "@/lib/utils";
import type { GetAllMailsPayload } from "@/lib/types/mail.interface";
import { buildMailMenu, useMailLabels, useMoveTargets, type MailMenuRequest } from "../../_components/mail-menu-items";

/** The opened message's "more" menu: the same entries as the list's right-click menu, plus Block domain. */
export function MailDropdown({
    children,
    mail,
    folder,
    onAction,
}: {
    children: React.ReactNode;
    mail: GetAllMailsPayload;
    /** Folder on screen (canonical path) */
    folder: string;
    onAction: (request: MailMenuRequest) => void;
}) {
    const moveTargets = useMoveTargets();
    const labels = useMailLabels();
    const entries = useMemo(
        () => buildMailMenu({ mail, folder, moveTargets, labels }),
        [mail, folder, moveTargets, labels]
    );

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
                            {entry.key === "block" && (
                                <DropdownMenuItem onClick={() => onAction({ action: "block_domain" })} className="gap-2 text-xs">
                                    <ShieldBan className="h-3.5 w-3.5" /> Block domain
                                </DropdownMenuItem>
                            )}
                        </React.Fragment>
                    );
                })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
