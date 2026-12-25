"use client";

import { cn } from "@/lib/utils";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";

import Badge from "@/components/common/badges";
import { CalendarClock, RefreshCcw } from "lucide-react";
import { useScheduledMails } from "@/hooks/use-scheduled-mails";

import { useMailStore } from "@/store/mails";
import { sentenceCase } from "change-case";
import { MailBoxIcon } from "./MailboxIcons";

import { API } from "@/lib/api/handler";
import { setActiveMailbox } from "@/lib/api/mailbox-context";
import { applyFolderCounts } from "@/db/mailbox-sync";
import { usePathname, useRouter } from "next/navigation";
import { CustomEventKey, useCustomEvent } from "@/hooks/use-custom-event";

export function ListFolders() {
    const [hoveredPath, setHoveredPath] = useState<string | null>(null);
    const [syncingPath, setSyncingPath] = useState<string | null>(null);
    const all_mailbox = useMailStore((state) => state.all_mailbox);
    const selected_mailbox = useMailStore((state) => state.selected_mailbox);
    const activeSharedMailbox = useMailStore((state) => state.activeSharedMailbox);
    const setActiveSharedMailbox = useMailStore((state) => state.setActiveSharedMailbox);
    const setSelectedMailbox = useMailStore((state) => state.setSelectedMailbox);
    const setError = useMailStore((state) => state.setError);
    const { listen } = useCustomEvent(CustomEventKey.SyncMailCounts);

    const pathname = usePathname();
    const router = useRouter();

    const fetchMailboxData = useCallback(async (current_mailbox: string) => {
        try {
            const { data } = await API.getMailboxUnReadCount(current_mailbox);
            if (!data.success) return;
            // Into the stored rows of the mailbox on screen; the list reads them live
            await applyFolderCounts({
                [current_mailbox]: {
                    total_count: data?.result?.total_count,
                    unread_count: data?.result?.unread_count,
                },
            });
        } catch (error) {
            console.log(error);
        }
    }, []);
    // The list itself comes from IndexedDB through a live query (components/common/MailboxListsSync):
    // no request here, on mount or on navigation.

    useEffect(() => {
        const unsubscribe = listen(fetchMailboxData);
        return () => {
            unsubscribe();
        };
    }, [listen, fetchMailboxData]);

    return (
        <Suspense fallback={<SkeletonMenuItem />}>
            <nav className="flex flex-col gap-0.5 px-2">
                {all_mailbox?.map((folder) => {
                    const isSelected = !activeSharedMailbox && (selected_mailbox === folder?.path || pathname.includes(folder?.path?.toLowerCase()));
                    const isHovered = hoveredPath === folder?.path;
                    const hasUnread = folder.unread_count > 0;

                    return (
                        <div
                            onClick={() => {
                                setActiveMailbox(null);
                                setActiveSharedMailbox(null, null);
                                setSelectedMailbox(folder.path.toLowerCase());
                                router.push(`/v2/u/mail/${folder.path.toLowerCase()}`);
                            }}
                            key={folder?.title}
                            className={cn(
                                "group flex items-center justify-between h-8 px-2 rounded-lg cursor-pointer",
                                "transition-colors duration-150 ease-out",
                                isSelected
                                    ? "bg-accent text-accent-foreground font-medium"
                                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                            )}
                            onMouseEnter={() => setHoveredPath(folder?.path)}
                            onMouseLeave={() => setHoveredPath(null)}
                        >
                            <Link
                                prefetch
                                href={`/v2/u/mail/${folder.path.toLowerCase()}`}
                                className="flex items-center gap-2 min-w-0 flex-1"
                            >
                                <MailBoxIcon name={folder?.path} key={folder?.path} />
                                <span className="text-[13px] truncate">
                                    {sentenceCase(folder?.title)}
                                </span>
                            </Link>

                            <div className="flex items-center gap-1">
                                {isHovered && (
                                    <button
                                        className="text-muted-foreground/50 hover:text-foreground p-0.5 rounded transition-colors duration-150"
                                        disabled={syncingPath === folder?.path}
                                        onClick={async (e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setSyncingPath(folder?.path);
                                            await fetchMailboxData(folder?.path);
                                            setSyncingPath(null);
                                        }}
                                    >
                                        <RefreshCcw size={12} className={syncingPath === folder?.path ? "animate-spin" : ""} />
                                    </button>
                                )}
                                {(hasUnread ? folder.unread_count : folder?.total_count) > 0 && (
                                    <span className={cn(
                                        "text-[11px] tabular-nums min-w-[1.25rem] text-center",
                                        hasUnread
                                            ? "rounded-full bg-primary/15 px-1.5 font-semibold text-primary"
                                            : "text-muted-foreground/50"
                                    )}>
                                        {hasUnread ? folder.unread_count : folder.total_count}
                                    </span>
                                )}
                            </div>
                        </div>
                    );
                })}
                <ScheduledEntry selected={pathname.startsWith("/v2/u/scheduled")} />
            </nav>
        </Suspense>
    );
}

/** "Scheduled": mail waiting for its send time. Shown only where the API supports scheduled send. */
function ScheduledEntry({ selected }: { selected: boolean }) {
    const { available, pending } = useScheduledMails();
    if (!available) return null;
    return (
        <Link
            prefetch
            href="/v2/u/scheduled"
            className={cn(
                "group flex items-center justify-between h-8 px-2 rounded-lg",
                "transition-colors duration-150 ease-out",
                selected ? "bg-accent text-accent-foreground font-medium" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
            )}
        >
            <span className="flex items-center gap-2 min-w-0 flex-1">
                <CalendarClock size={16} className="shrink-0" />
                <span className="text-[13px] truncate">Scheduled</span>
            </span>
            {pending > 0 && <span className="text-[11px] tabular-nums min-w-[1.25rem] text-center text-muted-foreground/70">{pending}</span>}
        </Link>
    );
}

function SkeletonMenuItem() {
    return (
        <div className="flex flex-col gap-1 px-2">
            {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between h-8 px-2 rounded-lg">
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded bg-muted animate-pulse" />
                        <div className="w-16 h-3 rounded bg-muted animate-pulse" />
                    </div>
                    <div className="w-4 h-3 rounded bg-muted animate-pulse" />
                </div>
            ))}
        </div>
    );
}
