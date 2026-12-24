// ============================================================================
// The From addresses the server lets this account send from (apiv2
// SenderPolicy): its own address, accepted aliases, wildcard subdomains and
// shared mailboxes with send_as. The composer's From uses it; null means the
// server predates the endpoint (404), and the composer falls back to its own list.
// ============================================================================

import { isAxiosError } from "axios";

import { instance } from "@/lib/api/api.instance";
import type { ApiResponse } from "@/lib/types";
import { cacheKey, type Fetcher } from "@/lib/cache";

export interface SendableAddress {
  /** For "wildcard", a pattern ("*@*.example.com"), not an address */
  email: string;
  name?: string;
  kind: "own" | "alias" | "wildcard" | "shared";
  /** "shared": the mailbox to send in (X-Mailbox-Email) */
  mailbox?: string;
}

export const sendableAddressesKey = (scope: string) => cacheKey(scope, "compose:sendable-addresses");

export const sendableAddressesApi = {
  /** The list, or null when the server has no such endpoint. */
  list: async (): Promise<SendableAddress[] | null> => {
    try {
      const { data } = await instance.get<ApiResponse<{ addresses: SendableAddress[] } | null>>("/api/v1/sendable-addresses");
      if (!data?.success || !data.result) throw new Error(data?.message || "Could not load the From addresses");
      return data.result.addresses ?? [];
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) return null;
      throw err;
    }
  },

  /** Fetcher for useCachedQuery(sendableAddressesKey(scope), …). */
  fetcher: (async () => sendableAddressesApi.list()) as Fetcher<SendableAddress[] | null>,
};
