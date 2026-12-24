// ============================================================================
// The account's allowed (safe) senders: addresses ("a@b.com") and whole
// domains ("b.com"). Authenticated mail from them skips spam filtering. The
// mail menu's "Not spam" choices add to the same server list, so it is read
// and changed here, never saved from a local copy. Blocked senders win over
// allowed ones, and adding an entry to one list takes it off the other.
// ============================================================================

import { instance } from "@/lib/api/api.instance";
import type { ApiResponse } from "@/lib/types";
import { accountScope, cacheKey, setCached, type Fetcher } from "@/lib/cache";

/** The list in the shared SWR cache (settings show it at once); every change below writes the server's answer. */
export const allowedSendersKey = (scope: string) => cacheKey(scope, "settings:allowed-senders");

/** Stores the server's list in the cache, e.g. the `allowed` list an unspam answers with. */
export function rememberAllowedSenders(entries: string[]): string[] {
  const scope = accountScope();
  if (scope) void setCached(allowedSendersKey(scope), entries).catch(() => undefined);
  return entries;
}

type EntriesResponse = ApiResponse<{ entries: string[] } | null>;

function entriesOf(data: EntriesResponse, fallback: string): string[] {
  if (!data?.success || !data.result) throw new Error(data?.message || fallback);
  return data.result.entries ?? [];
}

export const allowedSendersApi = {
  list: async (): Promise<string[]> =>
    entriesOf((await instance.get<EntriesResponse>("/api/v1/allowed-senders")).data, "Could not load the allowed senders"),

  /** Fetcher for useCachedQuery(allowedSendersKey(scope), …). */
  fetcher: (async () => allowedSendersApi.list()) as Fetcher<string[]>,

  /** Adds entries (an address, a domain or "@domain"); resolves to the whole list after the change. */
  add: async (entries: string[]): Promise<string[]> =>
    rememberAllowedSenders(
      entriesOf((await instance.post<EntriesResponse>("/api/v1/allowed-senders", { entries })).data, "Could not allow that sender"),
    ),

  /** Removes one entry; resolves to the whole list after the change. */
  remove: async (entry: string): Promise<string[]> =>
    rememberAllowedSenders(
      entriesOf(
        (await instance.delete<EntriesResponse>(`/api/v1/allowed-senders/${encodeURIComponent(entry)}`)).data,
        "Could not remove that sender",
      ),
    ),
};
