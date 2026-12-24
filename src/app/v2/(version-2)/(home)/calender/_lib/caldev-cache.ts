// ============================================================================
// CalDev cache: the calendar store's last known calendars, subscriptions and
// events in the shared IndexedDB cache (lib/cache), per signed-in account.
//
// On start the store is filled from the stored copy, so the calendar and the
// "upcoming meetings" widgets paint at once. The usual bootstrap then refreshes
// it: calendars and subscriptions are re-fetched, and events catch up with one
// CalendarEvent/changes delta from the stored JMAP state (a full range refetch
// when the server cannot compute it). Every change of the store (fetches, the
// live stream, optimistic edits) is written back, so the copy stays current.
//
// Not stored: the session, app passwords, and subscription source URLs (a
// private feed URL is a credential).
// ============================================================================

import { cacheKey, configureNamespace, getCached, setCached } from "@/lib/cache";
import type { CalDevCalendar, CalDevSubscription } from "./caldev-types";
import { useCalDevStore } from "./caldev-store";
import { hydrationPatch, toCachedEvents, toCachedSubscriptions, type CachedEvents, type CalDevCacheSlice } from "./caldev-cache-shape";

export const CALDEV_NS = {
  calendars: "calendar:calendars",
  subscriptions: "calendar:subscriptions",
  events: "calendar:events",
} as const;

configureNamespace(CALDEV_NS.events, { maxAge: 14 * 24 * 60 * 60 * 1000 });

const keysFor = (scope: string) => ({
  calendars: cacheKey(scope, CALDEV_NS.calendars),
  subscriptions: cacheKey(scope, CALDEV_NS.subscriptions),
  events: cacheKey(scope, CALDEV_NS.events),
});

/** Fill the store from the stored copy of `scope` (the signed-in email). Safe to race the bootstrap. */
export async function hydrateCalDev(scope: string): Promise<void> {
  const keys = keysFor(scope);
  try {
    const [calendars, subscriptions, events] = await Promise.all([
      getCached<CalDevCalendar[]>(keys.calendars),
      getCached<CalDevSubscription[]>(keys.subscriptions),
      getCached<CachedEvents>(keys.events),
    ]);
    const patch = hydrationPatch(useCalDevStore.getState(), { calendars, subscriptions, events });
    if (Object.keys(patch).length) useCalDevStore.setState(patch);
  } catch {
    return;
  }
}

const WRITE_DELAY_MS = 500;

/** Write the store back to the cache of `scope` whenever it changes. Returns the stop function. */
export function persistCalDev(scope: string): () => void {
  const keys = keysFor(scope);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let prev: CalDevCacheSlice = useCalDevStore.getState();

  const flush = () => {
    const s = useCalDevStore.getState();
    if (s.calendars !== prev.calendars && s.calendarsLoaded) void setCached(keys.calendars, s.calendars).catch(() => undefined);
    if (s.subscriptions !== prev.subscriptions && s.subscriptionsLoaded) {
      void setCached(keys.subscriptions, toCachedSubscriptions(s.subscriptions)).catch(() => undefined);
    }
    if (s.rawEvents !== prev.rawEvents || s.eventsSyncState !== prev.eventsSyncState || s.lastFetchRange !== prev.lastFetchRange) {
      const value = toCachedEvents(s);
      if (value) void setCached(keys.events, value).catch(() => undefined);
    }
    prev = s;
  };

  const unsubscribe = useCalDevStore.subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(flush, WRITE_DELAY_MS);
  });

  return () => {
    clearTimeout(timer);
    unsubscribe();
  };
}
