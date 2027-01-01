"use client";

import { useCachedQuery } from "@/hooks/use-cached-query";
import { useAppSelector } from "@/store/hooks";
import { useMailStore } from "@/store/mails";
import { fetchFollowUps, followUpsKey } from "@/lib/api/follow-ups";
import { fetchTemplates, templatesKey } from "@/lib/api/mail-templates";
import { fetchMerges, mergesKey } from "@/lib/api/mail-merges";

/** The signed-in account and the mailbox requests go to (a shared one, or null): the lists are kept per both. */
function useScope() {
  const account = useAppSelector((s) => s.accounts.currAccount?.email)?.toLowerCase() ?? null;
  const mailbox = useMailStore((s) => s.activeSharedMailbox);
  return { account, mailbox };
}

type Options = { refreshInterval?: number; staleTime?: number; enabled?: boolean };

/**
 * The mailbox's follow-ups (Waiting and Done), through the stale-while-revalidate cache. `available` is false only
 * when the API has no follow-up routes; then nothing about follow-ups (or mail merge, from the same release) shows.
 * Socket events refresh it (SocketContext).
 */
export function useFollowUps(options: Options = {}) {
  const { account, mailbox } = useScope();
  const key = followUpsKey(account, mailbox);
  const query = useCachedQuery(key, fetchFollowUps, { staleTime: options.staleTime ?? 30_000, refreshInterval: options.refreshInterval, enabled: options.enabled });
  const available = !!key && query.data?.unavailable !== true;
  const active = query.data?.active ?? [];
  const done = query.data?.done ?? [];
  /** What the sidebar counts: reminders that came and need a look (due or failed). */
  const attention = active.filter((f) => f.status === "due" || f.status === "failed").length;
  return { ...query, available, active, done, attention };
}

/** The mailbox's templates (a shared mailbox: its team's). */
export function useMailTemplates(options: Options = {}) {
  const { account, mailbox } = useScope();
  const key = templatesKey(account, mailbox);
  const query = useCachedQuery(key, fetchTemplates, { staleTime: options.staleTime ?? 60_000, enabled: options.enabled });
  const available = !!key && query.data?.unavailable !== true;
  return { ...query, available, items: query.data?.items ?? [] };
}

/** The mailbox's mail merges, newest first. */
export function useMailMerges(options: Options = {}) {
  const { account, mailbox } = useScope();
  const key = mergesKey(account, mailbox);
  const query = useCachedQuery(key, fetchMerges, { staleTime: options.staleTime ?? 10_000, refreshInterval: options.refreshInterval, enabled: options.enabled });
  const available = !!key && query.data?.unavailable !== true;
  return { ...query, available, items: query.data?.items ?? [] };
}

export const MAIL_MERGE_OFF_TEXT = "Your organization admin has turned off mail merge for this mailbox";
export const AUTO_FOLLOW_UP_OFF_TEXT = "Your organization admin has turned off automatic follow-ups for this mailbox";

/**
 * What an organization admin lets this mailbox do (plan_info.org_limits; absent for owners, admins and mailboxes
 * outside an organization: allowed). A shared mailbox has limits of its own, not known here: the server's refusal
 * (result.reason "org_policy") is shown then. Reminders and templates are never limited.
 */
export function useMailToolLimits() {
  const limits = useAppSelector((s) => s.accounts.currAccount?.plan_info?.org_limits);
  const sharedMailbox = useMailStore((s) => s.activeSharedMailbox);
  const own = sharedMailbox ? undefined : limits;
  return {
    mailMergeAllowed: own?.mail_merge_allowed !== false,
    autoFollowUpAllowed: own?.auto_follow_up_allowed !== false,
  };
}
