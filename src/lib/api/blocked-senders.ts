// ============================================================================
// The account's blocked senders: addresses ("a@b.com") and whole domains
// ("@b.com"). The server keeps one list (account settings
// blocked_sent_domain), which the mail menu's Block actions also write, so it
// is read and changed here, never saved from a local copy.
// ============================================================================

import { instance } from "@/lib/api/api.instance";
import type { ApiResponse } from "@/lib/types";

type EntriesResponse = ApiResponse<{ entries: string[] } | null>;

function entriesOf(data: EntriesResponse, fallback: string): string[] {
  if (!data?.success || !data.result) throw new Error(data?.message || fallback);
  return data.result.entries ?? [];
}

export const blockedSendersApi = {
  list: async (): Promise<string[]> =>
    entriesOf((await instance.get<EntriesResponse>("/api/v1/blocked-senders")).data, "Could not load the blocked senders"),

  /** Adds entries; resolves to the whole list after the change. */
  add: async (entries: string[]): Promise<string[]> =>
    entriesOf((await instance.post<EntriesResponse>("/api/v1/blocked-senders", { entries })).data, "Could not block that sender"),

  /** Removes one entry; resolves to the whole list after the change. */
  remove: async (entry: string): Promise<string[]> =>
    entriesOf(
      (await instance.delete<EntriesResponse>(`/api/v1/blocked-senders/${encodeURIComponent(entry)}`)).data,
      "Could not unblock that sender",
    ),
};
