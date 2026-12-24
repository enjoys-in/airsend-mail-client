"use client";

// Phone and intercom reads through the shared stale-while-revalidate cache (lib/cache): the last known profile,
// colleagues, call history and voicemail list show at once and refresh in the background. Live call state (active
// calls, join info, guest links, voicemail audio) is never cached. When the server says calling is off for this
// account (CALLING_DISABLED, 401, 403) the stored copy is dropped, so the error is never shown as data.

import { cacheKey, removeCached, type Fetcher } from "@/lib/cache";
import { useAppSelector } from "@/store/hooks";
import type { Colleague, IntercomMe, PhoneCall, PhoneVoicemail, VoiceOverview } from "./types";
import { intercomApi, voiceApi, VoiceApiError } from "./voice-api";

export const PHONE_NS = {
  overview: "phone:voice-overview",
  me: "phone:intercom-me",
  colleagues: "phone:colleagues",
  calls: "phone:calls",
  voicemails: "phone:voicemails",
} as const;

/** The signed-in account's cache scope (lower-cased email), or null before it is known. */
export function usePhoneScope(): string | null {
  const email = useAppSelector((s) => s.accounts?.currAccount?.email);
  const trimmed = email?.trim();
  return trimmed ? trimmed.toLowerCase() : null;
}

export function phoneKey(scope: string | null, ns: (typeof PHONE_NS)[keyof typeof PHONE_NS]): string | null {
  return scope ? cacheKey(scope, ns) : null;
}

/** The server turned calling off for this account (or no longer knows it): what is stored is no longer true. */
export function isCallingOff(error: unknown): boolean {
  return error instanceof VoiceApiError && (error.code === "CALLING_DISABLED" || error.status === 401 || error.status === 403);
}

function dropWhenOff<T>(run: () => Promise<T>): Fetcher<T> {
  return async ({ key }) => {
    try {
      return await run();
    } catch (error) {
      if (isCallingOff(error)) await removeCached(key);
      throw error;
    }
  };
}

export const fetchOverview: Fetcher<VoiceOverview> = dropWhenOff(() => voiceApi.me());

export const fetchIntercomMe: Fetcher<IntercomMe> = dropWhenOff(() => intercomApi.me());

export const fetchColleagues: Fetcher<Colleague[]> = dropWhenOff(async () => (await intercomApi.colleagues()).colleagues);

export const CALL_HISTORY_LIMIT = 30;

export const fetchCallHistory: Fetcher<PhoneCall[]> = dropWhenOff(async () => (await voiceApi.calls(CALL_HISTORY_LIMIT)).calls);

/** The list only: `audioUrl` is left out (audio is always fetched by id, never stored). */
export const fetchVoicemails: Fetcher<PhoneVoicemail[]> = dropWhenOff(async () =>
  (await voiceApi.voicemails()).voicemails.map((item) => ({ ...item, audioUrl: "" })),
);
