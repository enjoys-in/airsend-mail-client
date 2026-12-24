// ============================================================================
// Catch-all: mail to an address on the domain that has no mailbox goes to one
// receiving mailbox. A per-domain setting the domain's admin changes in the
// h-panel; a mailbox only reads it (GET /api/v1/catch-all).
// ============================================================================

import { instance } from "@/lib/api/api.instance";
import type { ApiResponse } from "@/lib/types";
import { cacheKey, type Fetcher } from "@/lib/cache";
import type { CatchAllStatus } from "@/lib/types/mail-rules";

export const catchAllKey = (scope: string) => cacheKey(scope, "settings:catch-all");

export const catchAllApi = {
  status: async (): Promise<CatchAllStatus> => {
    const { data } = await instance.get<ApiResponse<CatchAllStatus | null>>("/api/v1/catch-all");
    if (!data?.success || !data.result) throw new Error(data?.message || "Could not load the catch-all setting");
    return data.result;
  },
  /** Fetcher for useCachedQuery(catchAllKey(scope), …). */
  fetcher: (async () => catchAllApi.status()) as Fetcher<CatchAllStatus>,
};
