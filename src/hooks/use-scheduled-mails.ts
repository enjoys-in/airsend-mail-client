"use client";

import { useCachedQuery } from "@/hooks/use-cached-query";
import { useAppSelector } from "@/store/hooks";
import { useMailStore } from "@/store/mails";
import { fetchScheduledMails, SCHEDULE_SEND_ENABLED, scheduledMailsKey } from "@/lib/api/scheduled-mails";

/**
 * The mailbox's scheduled mail, through the stale-while-revalidate cache: the last list shows at
 * once and is refreshed in the background. `available` is false when scheduled send is off or the
 * API has no scheduled-mail routes; then nothing about it should show.
 */
export function useScheduledMails(options: { refreshInterval?: number } = {}) {
  const account = useAppSelector((s) => s.accounts.currAccount?.email)?.toLowerCase() ?? null;
  const mailbox = useMailStore((s) => s.activeSharedMailbox);
  const key = SCHEDULE_SEND_ENABLED ? scheduledMailsKey(account, mailbox) : null;
  const query = useCachedQuery(key, fetchScheduledMails, {
    enabled: SCHEDULE_SEND_ENABLED,
    staleTime: 15_000,
    refreshInterval: options.refreshInterval,
  });
  const available = SCHEDULE_SEND_ENABLED && !!key && query.data?.unavailable !== true;
  return { ...query, available, items: query.data?.items ?? [] };
}
