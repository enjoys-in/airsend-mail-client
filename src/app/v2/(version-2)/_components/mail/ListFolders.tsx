"use client";

import { cn } from "@/lib/utils";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";

import { MailboxCount } from "./MailboxCount";
import { RefreshCcw } from "lucide-react";
import { useScheduledMails } from "@/hooks/use-scheduled-mails";
import { useFollowUps } from "@/hooks/use-mail-tools";

import { useMailStore } from "@/store/mails";
import { sentenceCase } from "change-case";
import { MailBoxIcon } from "./MailboxIcons";
import { systemMailboxLabel } from "@/lib/mail/mailbox-aliases";

import { API } from "@/lib/api/handler";
import { setActiveMailbox } from "@/lib/api/mailbox-context";
import { applyFolderCounts, refreshFolderIfChanged } from "@/db/mailbox-sync";
import { useAppSelector } from "@/store/hooks";
import { usePathname, useRouter } from "next/navigation";
import { CustomEventKey, useCustomEvent } from "@/hooks/use-custom-event";
import { countShown, folderTint } from "@/lib/mail/folder-menu";
import { useFolderColorOptions } from "./use-folder-colors";
import { FolderContextMenu } from "./FolderContextMenu";
import { useFolderCountDisplay } from "./use-folder-count-display";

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
    const { emit: reloadOpenFolder } = useCustomEvent(CustomEventKey.SyncMail);
    const accountEmail = useAppSelector((state) => state.accounts.currAccount?.email);
    const { modeOf } = useFolderCountDisplay(accountEmail);
    const colorOptions = useFolderColorOptions();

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

    /** Refresh icon of a row: loads the folder again only when its counts on the server are not the stored ones. */
    const refreshFolder = async (path: string) => {
        setSyncingPath(path);
        try {
            const changed = await refreshFolderIfChanged(accountEmail, path);
            const onScreen = !activeSharedMailbox && pathname.toLowerCase().split("/")[4] === path.toLowerCase();
            if (changed && onScreen) reloadOpenFolder();
        } catch (error) {
            console.log(error);
        } finally {
            setSyncingPath(null);
        }
    };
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
                    const path = folder.path.toLowerCase();
                    const isSelected = !activeSharedMailbox && (selected_mailbox === folder?.path || pathname.includes(path));
                    const shown = countShown(folder, modeOf(folder?.path));
                    const label = systemMailboxLabel(folder?.path) ?? sentenceCase(folder?.title);
                    return (
                        <FolderContextMenu key={folder?.title} kind="mailbox" folder={{ ...folder, label }}>
                            <div>
                                <MailboxRow
                                    href={`/v2/u/mail/${path}`}
                                    icon={folder?.path}
                                    color={colorOptions.use ? folderTint(folder?.color) : undefined}
                                    label={label}
                                    selected={isSelected}
                                    count={shown.count}
                                    unread={shown.unread}
                                    onSelect={() => {
                                        setActiveMailbox(null);
                                        setActiveSharedMailbox(null, null);
                                        setSelectedMailbox(path);
                                        router.push(`/v2/u/mail/${path}`);
                                    }}
                                    hovered={hoveredPath === folder?.path}
                                    onHover={(on) => setHoveredPath(on ? folder?.path : null)}
                                    syncing={syncingPath === folder?.path}
                                    onSync={() => void refreshFolder(folder?.path)}
                                />
                            </div>
                        </FolderContextMenu>
                    );
                })}
                <ScheduledEntry selected={pathname.startsWith("/v2/u/scheduled")} />
                <MailToolEntries pathname={pathname} />
            </nav>
        </Suspense>
    );
}

/**
 * One row of the list: icon, label and count. Every row (the mailboxes and Scheduled) is this one,
 * so they share padding, icon size and count badge and line up.
 */
function MailboxRow({
    href,
    icon,
    color,
    label,
    selected,
    count,
    unread = false,
    onSelect,
    hovered = false,
    onHover,
    syncing = false,
    onSync,
}: {
    href: string;
    /** Mailbox path, or "scheduled": picks the icon (MailBoxIcon). */
    icon: string;
    /** The mailbox's chosen color (its menu's "Change color"): tints the icon. */
    color?: string;
    label: string;
    selected: boolean;
    count: number | null | undefined;
    /** The count is unread mail: shown as a badge. */
    unread?: boolean;
    onSelect: () => void;
    hovered?: boolean;
    onHover?: (on: boolean) => void;
    syncing?: boolean;
    /** Refresh this folder if it changed on the server (shown on hover). */
    onSync?: () => void;
}) {
    return (
        <div
            onClick={onSelect}
            className={cn(
                "group flex items-center justify-between h-8 px-2 rounded-lg cursor-pointer",
                "transition-colors duration-150 ease-out",
                selected
                    ? "bg-accent text-accent-foreground font-medium"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
            )}
            onMouseEnter={onHover ? () => onHover(true) : undefined}
            onMouseLeave={onHover ? () => onHover(false) : undefined}
        >
            <Link
                prefetch
                href={href}
                aria-current={selected ? "page" : undefined}
                className="flex items-center gap-2 min-w-0 flex-1"
            >
                <span className="flex shrink-0" style={color ? { color } : undefined}>
                    <MailBoxIcon name={icon} />
                </span>
                <span className="text-[13px] truncate">{label}</span>
            </Link>

            <div className="flex items-center gap-1">
                {hovered && onSync && (
                    <button
                        className="text-muted-foreground/50 hover:text-foreground p-0.5 rounded transition-colors duration-150"
                        disabled={syncing}
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onSync();
                        }}
                    >
                        <RefreshCcw size={12} className={syncing ? "animate-spin" : ""} />
                    </button>
                )}
                <MailboxCount count={count} unread={unread} />
            </div>
        </div>
    );
}

/** "Scheduled": mail waiting for its send time. Shown only where the API supports scheduled send. */
function ScheduledEntry({ selected }: { selected: boolean }) {
    const router = useRouter();
    const { available, pending } = useScheduledMails();
    if (!available) return null;
    return (
        <MailboxRow
            href="/v2/u/scheduled"
            icon="scheduled"
            label="Scheduled"
            selected={selected}
            count={pending}
            onSelect={() => router.push("/v2/u/scheduled")}
        />
    );
}

/**
 * "Follow-ups" (mail waiting for a reply; the count: reminders that came) and "Mail merge". Shown where the API has
 * follow-ups; mail merge came in the same release, so it shows with it.
 */
function MailToolEntries({ pathname }: { pathname: string }) {
    const router = useRouter();
    const { available, attention } = useFollowUps();
    if (!available) return null;
    return (
        <>
            <MailboxRow
                href="/v2/u/follow-ups"
                icon="follow-ups"
                label="Follow-ups"
                selected={pathname.startsWith("/v2/u/follow-ups")}
                count={attention}
                unread={attention > 0}
                onSelect={() => router.push("/v2/u/follow-ups")}
            />
            <MailboxRow
                href="/v2/u/mail-merge"
                icon="mail-merge"
                label="Mail merge"
                selected={pathname.startsWith("/v2/u/mail-merge")}
                count={null}
                onSelect={() => router.push("/v2/u/mail-merge")}
            />
        </>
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
