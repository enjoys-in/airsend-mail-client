// Pure helpers of caldev-cache.ts: what is stored, and what a stored copy may fill in the store.

import type { CalDevCalendar, CalDevEvent, CalDevSubscription } from "./caldev-types";

export interface CachedEvents {
  range: { after: string; before: string };
  /** JMAP CalendarEvent state the events were read at (delta sync starts from it). */
  state: string;
  events: CalDevEvent[];
}

export interface CalDevCacheSlice {
  calendars: CalDevCalendar[];
  calendarsLoaded: boolean;
  subscriptions: CalDevSubscription[];
  subscriptionsLoaded: boolean;
  rawEvents: CalDevEvent[];
  eventsSyncState: string;
  lastFetchRange: { after: string; before: string } | null;
}

const isTemp = (e: CalDevEvent) => !!e.id?.startsWith("temp-");

/** Subscriptions without their source URL. */
export function toCachedSubscriptions(list: CalDevSubscription[]): CalDevSubscription[] {
  return list.map((s) => ({ ...s, source_url: "" }));
}

/** What to store for the events, or null when nothing was fetched yet. Optimistic (temp-) events are left out. */
export function toCachedEvents(s: Pick<CalDevCacheSlice, "rawEvents" | "eventsSyncState" | "lastFetchRange">): CachedEvents | null {
  if (!s.lastFetchRange) return null;
  return { range: s.lastFetchRange, state: s.eventsSyncState, events: s.rawEvents.filter((e) => !isTemp(e)) };
}

/**
 * The store patch for a stored copy: only the parts nothing fresher has filled yet. Restored events bring their
 * range and state, so the bootstrap skips the range fetch and syncs the delta instead.
 */
export function hydrationPatch(
  s: CalDevCacheSlice,
  cached: { calendars?: CalDevCalendar[]; subscriptions?: CalDevSubscription[]; events?: CachedEvents },
): Partial<CalDevCacheSlice> {
  const patch: Partial<CalDevCacheSlice> = {};
  if (cached.calendars && !s.calendarsLoaded && !s.calendars.length) patch.calendars = cached.calendars;
  if (cached.subscriptions && !s.subscriptionsLoaded && !s.subscriptions.length) patch.subscriptions = cached.subscriptions;
  if (cached.events && !s.lastFetchRange && !s.rawEvents.length && cached.events.state) {
    patch.rawEvents = cached.events.events;
    patch.lastFetchRange = cached.events.range;
    patch.eventsSyncState = cached.events.state;
  }
  return patch;
}
