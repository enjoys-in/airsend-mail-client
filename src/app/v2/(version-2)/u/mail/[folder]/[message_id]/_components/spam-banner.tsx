"use client";

// ============================================================================
// "Why is this message in spam?": the box under an opened spam mail's sender
// (and under each spam message of a conversation). A blocked sender or domain
// can be unblocked here, and the mail moved to the inbox; both need the
// "manage" role on a shared mailbox, as the mail menu's own actions do.
// ============================================================================

import React, { useId, useState } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCachedQuery } from "@/hooks/use-cached-query";
import { accountScope } from "@/lib/cache";
import { blockedSendersApi, blockedSendersKey } from "@/lib/api/blocked-senders";
import { isSpamFolder, spamReason, type MailSpamInfo } from "@/lib/mail/spam-reason";
import { cn } from "@/lib/utils";
import { useMailStore } from "@/store/mails";

/** Where blocked senders are listed and removed */
const BLOCKED_SENDERS_SETTINGS = "/v2/u/settings#email-config";

export function SpamBanner({
    from,
    folder,
    spamInfo,
    onMoveToInbox,
    className,
}: {
    /** The mail's From ("Name <address>" or an address) */
    from: string | null | undefined;
    /** The mail's own folder: the banner shows only in Spam (Junk…) */
    folder: string | null | undefined;
    /** What intake stored about its spam check, when the payload has it */
    spamInfo?: MailSpamInfo | null;
    /** Moves this mail to the inbox (not spam); resolves once done or failed */
    onMoveToInbox: () => Promise<unknown>;
    className?: string;
}) {
    const inSpam = isSpamFolder(folder);
    const activeSharedMailbox = useMailStore((s) => s.activeSharedMailbox);
    const activeSharedRole = useMailStore((s) => s.activeSharedRole);
    // As the mail menu's unblock / not spam: a shared mailbox needs "manage" (or "send as")
    const canManage = !activeSharedMailbox || activeSharedRole === "manage" || activeSharedRole === "send_as";

    // The mailbox's blocked list (the one Settings and the Block actions use), only for mail in Spam
    const scope = accountScope();
    const blockedQuery = useCachedQuery(
        inSpam && scope ? blockedSendersKey(scope, activeSharedMailbox) : null,
        blockedSendersApi.fetcher,
        { revalidateOnFocus: false },
    );
    const [busy, setBusy] = useState(false);
    // Set once unblocked here: the banner offers the move, as the reason is gone
    const [unblocked, setUnblocked] = useState<string | null>(null);
    const headingId = useId();

    if (!inSpam) return null;
    // Not known yet whether the sender is blocked: nothing rather than the wrong reason for a moment
    if (blockedQuery.data === undefined && !blockedQuery.error) return null;
    const reason = spamReason({ from, folder, blocked: blockedQuery.data ?? [], spamInfo });
    if (!reason) return null;

    const blocked = reason.kind === "blocked_sender" || reason.kind === "blocked_domain";
    // The info keeps explaining blocking once unblocked here
    const aboutBlocking = blocked || !!unblocked;
    const who = reason.kind === "blocked_domain" ? reason.domain : reason.address;

    const unblock = async () => {
        if (!blocked || busy) return;
        setBusy(true);
        try {
            await blockedQuery.mutate(await blockedSendersApi.remove(reason.entry));
            setUnblocked(who);
            toast.success(`Unblocked ${who}`);
        } catch (err) {
            toast.error(err instanceof Error && err.message ? err.message : "Could not unblock that sender");
        } finally {
            setBusy(false);
        }
    };

    const moveToInbox = async () => {
        if (busy) return;
        setBusy(true);
        try {
            await onMoveToInbox();
        } finally {
            setBusy(false);
        }
    };

    let text: React.ReactNode;
    if (unblocked) {
        text = "Unblocked. Move this message to your inbox?";
    } else if (reason.kind === "blocked_sender") {
        text = <>You have blocked <span className="font-medium text-foreground break-all">{reason.address}</span>.</>;
    } else if (reason.kind === "blocked_domain") {
        text = <>You have blocked messages from <span className="font-medium text-foreground break-all">{reason.domain}</span>.</>;
    } else {
        text = ["This message was marked as spam.", ...reason.details].join(" ");
    }

    return (
        <section
            aria-labelledby={headingId}
            className={cn("flex items-start gap-3 rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm dark:bg-muted/30", className)}
        >
            <div className="min-w-0 flex-1">
                {/* Announced when it changes (unblocked) */}
                <p role="status" className="text-muted-foreground">
                    <span id={headingId} className="font-semibold text-foreground">
                        Why is this message in spam?
                    </span>{" "}
                    {text}
                </p>
                {canManage && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {blocked && !unblocked && (
                            <Button variant="outline" size="sm" className="h-8 rounded-full px-4" disabled={busy} onClick={() => void unblock()}>
                                {reason.kind === "blocked_domain" ? "Unblock domain" : "Unblock sender"}
                            </Button>
                        )}
                        <Button
                            variant={blocked && !unblocked ? "ghost" : "outline"}
                            size="sm"
                            className={cn("h-8 rounded-full px-4", blocked && !unblocked && "text-primary hover:text-primary")}
                            disabled={busy}
                            onClick={() => void moveToInbox()}
                        >
                            Move to Inbox
                        </Button>
                    </div>
                )}
            </div>
            <Popover>
                <PopoverTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="-mr-2 -mt-1 h-8 w-8 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
                        aria-label={aboutBlocking ? "About blocked senders" : "About spam"}
                    >
                        <Info className="h-4 w-4" aria-hidden />
                    </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 text-sm">
                    {aboutBlocking ? (
                        <p>
                            Mail from senders and domains you block goes straight to Spam, and they aren&apos;t told. Unblocking
                            lets their new mail reach your inbox again; mail already in Spam stays there until you move it.
                        </p>
                    ) : (
                        <p>
                            Mail goes to Spam when the spam filter flags it, when it fails the sender&apos;s authentication
                            checks (SPF, DKIM), by one of your rules, or when it was reported as spam. Moving it to your inbox
                            moves this message only.
                        </p>
                    )}
                    <Link href={BLOCKED_SENDERS_SETTINGS} className="mt-2 inline-block font-medium text-primary underline-offset-4 hover:underline">
                        Manage blocked senders in Settings
                    </Link>
                </PopoverContent>
            </Popover>
        </section>
    );
}
