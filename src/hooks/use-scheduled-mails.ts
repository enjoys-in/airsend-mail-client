"use client";

import { useCachedQuery } from "@/hooks/use-cached-query";
import { useAppSelector } from "@/store/hooks";
import { useMailStore } from "@/store/mails";
import { fetchScheduledMails, scheduledMailsKey } from "@/lib/api/scheduled-mails";

/**
 * The mailbox's scheduled mail, through the stale-while-revalidate cache: the last list shows at
 * once and is refreshed in the background. Scheduled send is on by default; `available` is false
 * only when the API has no scheduled-mail routes (GET /scheduled-mails answered 404, cached per
 * account and mailbox); then nothing about it should show.
 */
export function useScheduledMails(options: { refreshInterval?: number; staleTime?: number } = {}) {
  const account = useAppSelector((s) => s.accounts.currAccount?.email)?.toLowerCase() ?? null;
  const mailbox = useMailStore((s) => s.activeSharedMailbox);
  const key = scheduledMailsKey(account, mailbox);
  const query = useCachedQuery(key, fetchScheduledMails, {
    staleTime: options.staleTime ?? 15_000,
    refreshInterval: options.refreshInterval,
  });
  const available = !!key && query.data?.unavailable !== true;
  const items = query.data?.items ?? [];
  /** What the sidebar entries count: mail still waiting (not already going out). */
  const pending = items.filter((m) => m.status !== "sending").length;
  return { ...query, available, items, pending };
}
