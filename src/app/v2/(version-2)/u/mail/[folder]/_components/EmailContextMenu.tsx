"use client"
import React, { useMemo } from "react"

import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuPortal,
    ContextMenuSeparator,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
    ContextMenuShortcut,
} from "@/components/ui/context-menu"
import { useParams } from "next/navigation"
import { cn } from "@/lib/utils"
import { GetAllMailsPayload } from "@/lib/types/mail.interface"
import { Check } from "lucide-react"
import type { MailActionRequest } from "@/lib/mail/mail-actions"
import { buildMailMenu, useMailLabels, useMoveTargets, type MailMenuRequest } from "./mail-menu-items"
import { useInboxCategoryMode } from "@/hooks/use-inbox-category-mode";

/* ──────────────────────── Types ──────────────────────── */

interface EmailContextMenuProps {
    children: React.ReactNode
    item: GetAllMailsPayload
    /** The menu's request (folder_path, label, until…) for this row's mail */
    onAction: (request: MailActionRequest) => void
}

/* ──────────────────────── Helpers ──────────────────────── */

/** Styled menu item wrapper */
const MenuItem = React.memo(({
    icon: Icon,
    label,
    shortcut,
    danger,
    active,
    activeColor,
    onClick,
}: {
    icon: React.ElementType
    label: string
    shortcut?: string
    danger?: boolean
    active?: boolean
    activeColor?: string
    onClick?: () => void
}) => (
    <ContextMenuItem
        onClick={onClick}
        className={cn(
            "flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] rounded-md cursor-default",
            "transition-colors duration-100",
            danger && "text-destructive focus:text-destructive focus:bg-destructive/10",
        )}
    >
        <Icon
            className={cn(
                "h-4 w-4 flex-shrink-0",
                active && activeColor,
                danger && "text-destructive",
            )}
            strokeWidth={1.8}
        />
        <span className="flex-1">{label}</span>
        {shortcut && (
            <ContextMenuShortcut className="text-[11px] text-muted-foreground/50 ml-auto pl-4">
                {shortcut}
            </ContextMenuShortcut>
        )}
    </ContextMenuItem>
))
MenuItem.displayName = "MenuItem"

/** Sub-menu trigger wrapper */
const SubTrigger = React.memo(({ icon: Icon, label }: { icon: React.ElementType; label: string }) => (
    <ContextMenuSubTrigger className="flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] rounded-md">
        <Icon className="h-4 w-4 flex-shrink-0 text-muted-foreground" strokeWidth={1.8} />
        <span>{label}</span>
    </ContextMenuSubTrigger>
))
SubTrigger.displayName = "SubTrigger"

/* ──────────────────────── Component ──────────────────────── */

export function EmailContextMenu({ children, item, onAction }: EmailContextMenuProps) {
    const { folder } = useParams() as { folder?: string }
    const moveTargets = useMoveTargets()
    const labels = useMailLabels()
    const categoryMode = useInboxCategoryMode()
    const entries = useMemo(
        () => buildMailMenu({ mail: item, folder: folder ?? "", moveTargets, labels, categories: categoryMode !== "off" }),
        [item, folder, moveTargets, labels, categoryMode]
    )
    const run = (request: MailMenuRequest) => () => onAction({ ...request, message_id: [item.message_id] })

    return (
        <ContextMenu>
            <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
            <ContextMenuContent
                className={cn(
                    "w-60 rounded-xl p-1.5",
                    "bg-popover/95 backdrop-blur-xl supports-[backdrop-filter]:bg-popover/80",
                    "border border-border/50 shadow-xl shadow-black/10 dark:shadow-black/30",
                    "animate-in fade-in-0 zoom-in-95 duration-150",
                )}
            >
                {entries.map((entry) => {
                    if (entry.type === "separator") {
                        return <ContextMenuSeparator key={entry.key} className="my-1 bg-border/40" />
                    }
                    if (entry.type === "sub") {
                        return (
                            <ContextMenuSub key={entry.key}>
                                <SubTrigger icon={entry.icon} label={entry.label} />
                                {/* Portalled: the menu's backdrop-blur makes it the containing block of a nested
                                    fixed-position submenu, and its overflow-hidden then clipped the submenu away */}
                                <ContextMenuPortal>
                                    <ContextMenuSubContent className="w-44 max-h-72 overflow-y-auto rounded-xl p-1.5 border-border/50 bg-popover/95 backdrop-blur-xl shadow-xl">
                                        {entry.items.map((sub) => (
                                            <ContextMenuItem
                                                key={sub.key}
                                                className="flex items-center gap-2 text-[13px] px-2.5 py-1.5 rounded-md"
                                                onClick={run(sub.request)}
                                            >
                                                <span className="flex-1 truncate">{sub.label}</span>
                                                {sub.checked && <Check className="h-3.5 w-3.5 text-primary" />}
                                            </ContextMenuItem>
                                        ))}
                                    </ContextMenuSubContent>
                                </ContextMenuPortal>
                            </ContextMenuSub>
                        )
                    }
                    return (
                        <MenuItem
                            key={entry.key}
                            icon={entry.icon}
                            label={entry.label}
                            shortcut={entry.shortcut}
                            danger={entry.danger}
                            active={entry.active}
                            activeColor={entry.activeColor}
                            onClick={run(entry.request)}
                        />
                    )
                })}
            </ContextMenuContent>
        </ContextMenu>
    )
}
