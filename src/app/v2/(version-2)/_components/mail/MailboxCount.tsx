import { cn } from "@/lib/utils";

const PILL = "rounded-full bg-primary/15 px-1.5 font-semibold text-primary";
const FAINT = "text-muted-foreground/50";
const NUMBER = "shrink-0 text-[11px] tabular-nums min-w-[1.25rem] text-center";

/**
 * A sidebar row's count, the same in every mailbox list (the account's own, the phone sheet, shared
 * mailboxes): unread mail as a tinted pill, else the total, faint. Nothing when there is no mail.
 * With `total` (shared mailboxes, as on desktop): all the mail, faint, always, after the pill when some is unread.
 */
export function MailboxCount({
    count,
    unread = false,
    total,
    className,
}: {
    count: number | null | undefined;
    /** The count is unread mail: shown as the pill. */
    unread?: boolean;
    /** All the row's mail, shown faint next to the unread pill. */
    total?: number | null;
    className?: string;
}) {
    const pill = unread && !!count && count > 0 ? count : 0;
    const faint = total === undefined ? (unread ? 0 : Number(count) || 0) : Number(total) || 0;
    if (pill <= 0 && faint <= 0) return null;
    if (pill > 0 && faint > 0) {
        return (
            <span className={cn("flex shrink-0 items-center gap-1", className)}>
                <span className={cn(NUMBER, PILL)}>{pill}</span>
                <span className={cn(NUMBER, FAINT)}>{faint}</span>
            </span>
        );
    }
    return <span className={cn(NUMBER, pill > 0 ? PILL : FAINT, className)}>{pill > 0 ? pill : faint}</span>;
}

/** The count a mailbox row shows: its unread mail when it has some, else all its mail. */
export function mailboxCountOf(m: { unread_count?: number | null; total_count?: number | null }) {
    const unread = Number(m.unread_count) || 0;
    return unread > 0 ? { count: unread, unread: true } : { count: Number(m.total_count) || 0, unread: false };
}
