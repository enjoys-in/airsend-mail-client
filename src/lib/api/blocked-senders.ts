// ============================================================================
// The account's blocked senders: addresses ("a@b.com") and whole domains
// ("@b.com"). The server keeps one list (account settings
// blocked_sent_domain), which the mail menu's Block actions also write, so it
// is read and changed here, never saved from a local copy.
// ============================================================================

import { instance } from "@/lib/api/api.instance";
import type { ApiResponse } from "@/lib/types";
import { accountScope, cacheKey, setCached, type Fetcher } from "@/lib/cache";
import { getActiveMailbox } from "@/lib/api/mailbox-context";

/**
 * The list in the shared SWR cache (settings show it at once); every change below writes the server's answer.
 * `mailbox`: a shared mailbox's own list (the API answers for the tab's mailbox, X-Mailbox-Email); none for the
 * account's own. Kept under the account's scope, so signing out clears it with the rest.
 */
export const blockedSendersKey = (scope: string, mailbox?: string | null) =>
  cacheKey(scope, "settings:blocked-senders", mailbox ? mailbox.trim().toLowerCase() : undefined);

/** Stores the server's list in the cache, e.g. the `blocked` list a block action answers with (for the tab's mailbox). */
export function rememberBlockedSenders(entries: string[]): string[] {
  const scope = accountScope();
  if (scope) void setCached(blockedSendersKey(scope, getActiveMailbox()), entries).catch(() => undefined);
  return entries;
}

type EntriesResponse = ApiResponse<{ entries: string[] } | null>;

function entriesOf(data: EntriesResponse, fallback: string): string[] {
  if (!data?.success || !data.result) throw new Error(data?.message || fallback);
  return data.result.entries ?? [];
}

export const blockedSendersApi = {
  list: async (): Promise<string[]> =>
    entriesOf((await instance.get<EntriesResponse>("/api/v1/blocked-senders")).data, "Could not load the blocked senders"),

  /** Fetcher for useCachedQuery(blockedSendersKey(scope), …). */
  fetcher: (async () => blockedSendersApi.list()) as Fetcher<string[]>,

  /** Adds entries; resolves to the whole list after the change. */
  add: async (entries: string[]): Promise<string[]> =>
    rememberBlockedSenders(entriesOf((await instance.post<EntriesResponse>("/api/v1/blocked-senders", { entries })).data, "Could not block that sender")),

  /** Removes one entry; resolves to the whole list after the change. */
  remove: async (entry: string): Promise<string[]> =>
    rememberBlockedSenders(
      entriesOf(
        (await instance.delete<EntriesResponse>(`/api/v1/blocked-senders/${encodeURIComponent(entry)}`)).data,
        "Could not unblock that sender",
      ),
    ),
};
