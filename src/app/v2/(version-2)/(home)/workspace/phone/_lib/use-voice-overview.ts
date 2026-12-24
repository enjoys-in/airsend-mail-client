"use client";

import { useCachedQuery } from "@/hooks/use-cached-query";
import { fetchOverview, PHONE_NS, phoneKey, usePhoneScope } from "./phone-cache";
import type { VoiceOverview } from "./types";

/**
 * undefined while nothing is known yet, null when the overview could not be loaded (calling outside numbers is off).
 * The stored overview shows at once; it is re-asked when the phone page opens (at most once a minute), not on focus.
 */
export function useVoiceOverview(): VoiceOverview | null | undefined {
  const { data, error } = useCachedQuery(phoneKey(usePhoneScope(), PHONE_NS.overview), fetchOverview, {
    staleTime: 60_000,
    revalidateOnFocus: false,
  });
  if (data !== undefined) return data;
  return error ? null : undefined;
}
