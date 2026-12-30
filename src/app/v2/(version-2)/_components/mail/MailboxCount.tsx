import { cn } from "@/lib/utils";

/**
 * A sidebar row's count, the same in every mailbox list (the account's own, the phone sheet, shared
 * mailboxes): unread mail as a tinted pill, else the total, faint. Nothing when there is no mail.
 */
export function MailboxCount({
    count,
    unread = false,
    className,
}: {
    count: number | null | undefined;
    /** The count is unread mail: shown as the pill. */
    unread?: boolean;
    className?: string;
}) {
    if (!count || count <= 0) return null;
    return (
        <span
            className={cn(
                "shrink-0 text-[11px] tabular-nums min-w-[1.25rem] text-center",
                unread ? "rounded-full bg-primary/15 px-1.5 font-semibold text-primary" : "text-muted-foreground/50",
                className
            )}
        >
            {count}
        </span>
    );
}

/** The count a mailbox row shows: its unread mail when it has some, else all its mail. */
export function mailboxCountOf(m: { unread_count?: number | null; total_count?: number | null }) {
    const unread = Number(m.unread_count) || 0;
    return unread > 0 ? { count: unread, unread: true } : { count: Number(m.total_count) || 0, unread: false };
}
