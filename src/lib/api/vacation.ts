// ============================================================================
// The mailbox's vacation responder (GET/PUT /api/v1/vacation). The settings
// form and the mail view's "on vacation" banner read the same cached copy;
// every change writes the server's answer to it.
// ============================================================================

import { instance } from "@/lib/api/api.instance";
import type { ApiResponse } from "@/lib/types";
import { accountScope, cacheKey, setCached, type Fetcher } from "@/lib/cache";
import type { VacationState } from "@/lib/types/mail-rules";

export const vacationKey = (scope: string) => cacheKey(scope, "settings:vacation");

export type VacationInput = Partial<Omit<VacationState, "active">>;

function resultOf(data: ApiResponse<VacationState | null> | undefined, fallback: string): VacationState {
  if (!data?.success || !data.result) throw new Error(data?.message || fallback);
  return data.result;
}

function remember(state: VacationState): VacationState {
  const scope = accountScope();
  if (scope) void setCached(vacationKey(scope), state).catch(() => undefined);
  return state;
}

export const vacationApi = {
  get: async (): Promise<VacationState> =>
    resultOf((await instance.get<ApiResponse<VacationState | null>>("/api/v1/vacation")).data, "Could not load the vacation reply"),

  /** Fetcher for useCachedQuery(vacationKey(scope), …). */
  fetcher: (async () => vacationApi.get()) as Fetcher<VacationState>,

  /** Saves the responder (or just { enabled: false } to turn it off); resolves to the saved state. */
  save: async (input: VacationInput): Promise<VacationState> =>
    remember(resultOf((await instance.put<ApiResponse<VacationState | null>>("/api/v1/vacation", input)).data, "Could not save the vacation reply")),
};
