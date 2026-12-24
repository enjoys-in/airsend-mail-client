// ============================================================================
// Addresses mail rules forward or redirect to. A new address gets a one-time
// confirmation link (sent by the server when a rule naming it is saved); until
// it is clicked the server skips that forward. The mailbox's own address,
// aliases and shared mailboxes need no confirmation. null: the server predates
// the endpoint (404), and the rule builder shows no status.
// ============================================================================

import { isAxiosError } from "axios";

import { instance } from "@/lib/api/api.instance";
import type { ApiResponse } from "@/lib/types";
import { cacheKey, type Fetcher } from "@/lib/cache";

export type ForwardTargetStatus = "verified" | "pending" | "expired";

export interface ForwardTarget {
  address: string;
  status: ForwardTargetStatus;
  created_at?: string | null;
  verified_at?: string | null;
  last_sent_at?: string | null;
  expires_at?: string | null;
}

export interface ForwardTargets {
  targets: ForwardTarget[];
  /** Addresses forwarded to without a confirmation. */
  pre_verified: string[];
}

/** How the builder labels an address: its target's status, "pre_verified", or "unknown" (no link sent yet: it is on save). */
export type ForwardAddressStatus = ForwardTargetStatus | "pre_verified" | "unknown";

export const forwardTargetsKey = (scope: string) => cacheKey(scope, "settings:forward-targets");

function errorText(err: unknown, fallback: string): string {
  if (isAxiosError(err)) return (err.response?.data as { message?: string } | undefined)?.message || fallback;
  return err instanceof Error && err.message ? err.message : fallback;
}

const sameAddress = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The status of one address in the list (null list: the server doesn't confirm addresses). */
export function forwardAddressStatus(list: ForwardTargets | null | undefined, address: string): ForwardAddressStatus | null {
  if (!list || !address.trim()) return null;
  if (list.pre_verified.some((a) => sameAddress(a, address))) return "pre_verified";
  return list.targets.find((t) => sameAddress(t.address, address))?.status ?? "unknown";
}

export const forwardTargetsApi = {
  /** The list, or null when the server has no such endpoint. */
  list: async (): Promise<ForwardTargets | null> => {
    try {
      const { data } = await instance.get<ApiResponse<ForwardTargets | null>>("/api/v1/forward-targets");
      if (!data?.success || !data.result) throw new Error(data?.message || "Could not load the forwarding addresses");
      return { targets: data.result.targets ?? [], pre_verified: data.result.pre_verified ?? [] };
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) return null;
      throw err;
    }
  },

  /** Fetcher for useCachedQuery(forwardTargetsKey(scope), …). */
  fetcher: (async () => forwardTargetsApi.list()) as Fetcher<ForwardTargets | null>,

  /** Mails a new confirmation link to the address (limited: once per 10 minutes per address, 10 a day). */
  resend: async (address: string): Promise<void> => {
    try {
      const { data } = await instance.post<ApiResponse<{ target: ForwardTarget } | null>>(
        `/api/v1/forward-targets/${encodeURIComponent(address.trim())}/resend`,
      );
      if (!data?.success) throw new Error(data?.message || "Could not send the confirmation again");
    } catch (err) {
      throw new Error(errorText(err, "Could not send the confirmation again"));
    }
  },
};
