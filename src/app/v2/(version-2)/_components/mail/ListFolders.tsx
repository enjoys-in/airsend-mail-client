"use client";

import { cn } from "@/lib/utils";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import Badge from "@/components/common/badges";
import { CalendarClock, RefreshCcw } from "lucide-react";
import { useScheduledMails } from "@/hooks/use-scheduled-mails";

import { useMailStore } from "@/store/mails";
import { sentenceCase } from "change-case";
import { MailBoxIcon } from "./MailboxIcons";

import { API } from "@/lib/api/handler";
import { setActiveMailbox } from "@/lib/api/mailbox-context";
import { db } from "@/db";
import { claimMailboxesFor, syncFolderLabels } from "@/db/mailbox-sync";
import { useAppSelector } from "@/store/hooks";
import { usePathname, useRouter } from "next/navigation";
import { MailLablesType } from "@/lib/types/MailBoxListResponse.interface";
import { CustomEventKey, useCustomEvent } from "@/hooks/use-custom-event";
import { sortById } from "@/lib/mail/mailbox-rows";

export function ListFolders() {
    const [hoveredPath, setHoveredPath] = useState<string | null>(null);
    const [syncingPath, setSyncingPath] = useState<string | null>(null);
    const all_mailbox = useMailStore((state) => state.all_mailbox);
    const selected_mailbox = useMailStore((state) => state.selected_mailbox);
    const activeSharedMailbox = useMailStore((state) => state.activeSharedMailbox);
    const setActiveSharedMailbox = useMailStore((state) => state.setActiveSharedMailbox);
    const setSelectedMailbox = useMailStore((state) => state.setSelectedMailbox);
    const setAllMailbox = useMailStore((state) => state.setAllMailbox);
    const setError = useMailStore((state) => state.setError);
    const setAllFolders = useMailStore((state) => state.setAllFolders);
    const setAllLabels = useMailStore((state) => state.setAllLabels);
    const { listen } = useCustomEvent(CustomEventKey.SyncMailCounts);

    const pathname = usePathname();
    const router = useRouter();

    const fetchMailboxData = useCallback(async (current_mailbox: string) => {
        try {
            const { data } = await API.getMailboxUnReadCount(current_mailbox);
            if (!data.success) return;

            const counts = {
                total_count: data?.result?.total_count,
                unread_count: data?.result?.unread_count,
                read_count: data?.result?.read_count,
            };

            // Update Dexie cache. Case-insensitive: callers pass the URL folder
            // ("inbox") while mailbox paths are stored as "INBOX", so the old
            // exact match never updated the counts.
            await db.mailboxes
                .where("path")
                .equalsIgnoreCase(current_mailbox)
                .modify(counts);

            // Read latest all_mailbox from store to avoid stale closure
            const latestMailbox = useMailStore.getState().all_mailbox;
            const target = current_mailbox.toLowerCase();

            // Update Zustand state so UI reflects the change
            setAllMailbox(
                latestMailbox.map((m) =>
                    m.path?.toLowerCase() === target ? { ...m, ...counts } : m
                ) as any
            );
        } catch (error) {
            console.log(error);
        }
    }, [setAllMailbox]);
    const syncMailboxAndLables = async () => {
        try {
            const result = await syncFolderLabels(accountEmail);
            if (!result) return;
            // By id, as stored: the API answers by title
            const rows = sortById(result);
            setAllMailbox(rows.filter((item: any) => item.type === MailLablesType.MAILBOX) as any[]);
            setAllLabels(rows.filter((item: any) => item.type === MailLablesType.LABEL) as any[]);
            setAllFolders(rows.filter((item: any) => item.type === MailLablesType.FOLDER) as any[]);
        } catch (error) { }
    };
    // Live view of the mailboxes table: counts written by the EventBridge
    // (socket read/unread/move/delete events) now reach the sidebar. Before,
    // Dexie was read once on mount and those writes were never shown.
    // Only the signed-in account's list (another sign-in's stored list is dropped first)
    const accountEmail = useAppSelector((state) => state.accounts.currAccount?.email) ?? null;
    const cachedMailboxes = useLiveQuery(async () => {
        if (!accountEmail || !(await claimMailboxesFor(accountEmail))) return undefined;
        return sortById(await db.mailboxes.toArray());
    }, [accountEmail]);
    const initialSyncRef = useRef(false);
    const collectionsLoadedRef = useRef(false);

    useEffect(() => {
        if (!cachedMailboxes) return;
        // Refresh from the API once per load, also over a cache: mailboxes the server adds later (such as
        // "snoozed") never showed up for an account that already had a cached list.
        // (syncFolderLabels asks at most once a minute per account, so remounting the sidebar doesn't.)
        if (!initialSyncRef.current) {
            initialSyncRef.current = true;
            syncMailboxAndLables();
        }

        setAllMailbox(
            cachedMailboxes.filter(
                (item: any) => item.type === MailLablesType.MAILBOX
            ) as any[]
        );
        // Labels/folders: load from cache once only, so locally created
        // (unsaved) folders/labels aren't wiped by later count updates.
        if (collectionsLoadedRef.current) return;
        collectionsLoadedRef.current = true;
        setAllLabels(
            cachedMailboxes.filter((item: any) => item.type === MailLablesType.LABEL) as any[]
        );
        setAllFolders(
            cachedMailboxes.filter(
                (item: any) => item.type === MailLablesType.FOLDER
            ) as any[]
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cachedMailboxes]);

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
