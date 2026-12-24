// Run: npx tsx "src/app/v2/(version-2)/(home)/calender/_lib/caldev-cache-shape.test.ts"
import assert from "node:assert/strict";
import { hydrationPatch, toCachedEvents, toCachedSubscriptions, type CalDevCacheSlice } from "./caldev-cache-shape";
import type { CalDevCalendar, CalDevEvent, CalDevSubscription } from "./caldev-types";

const cal = { id: "c1", name: "Work" } as CalDevCalendar;
const ev = (id: string) => ({ id, calendar_id: "c1" }) as CalDevEvent;
const range = { after: "2026-12-01T00:00:00.000Z", before: "2027-01-31T00:00:00.000Z" };

const empty: CalDevCacheSlice = {
  calendars: [],
  calendarsLoaded: false,
  subscriptions: [],
  subscriptionsLoaded: false,
  rawEvents: [],
  eventsSyncState: "",
  lastFetchRange: null,
};

// Nothing fetched yet: no events entry; optimistic events are left out
assert.equal(toCachedEvents(empty), null);
assert.deepEqual(toCachedEvents({ rawEvents: [ev("e1"), ev("temp-x")], eventsSyncState: "s9", lastFetchRange: range }), {
  range,
  state: "s9",
  events: [ev("e1")],
});

// Subscription source URLs (private feed URLs) are never stored
const sub = { id: "s1", display_name: "Holidays", source_url: "https://cal.example/private-abc/basic.ics" } as CalDevSubscription;
assert.deepEqual(toCachedSubscriptions([sub]), [{ ...sub, source_url: "" }]);
assert.equal(sub.source_url.length > 0, true, "does not mutate the store's copy");

// An empty store takes everything, events with their range and state (so the bootstrap syncs the delta)
const cached = { calendars: [cal], subscriptions: [sub], events: { range, state: "s9", events: [ev("e1")] } };
assert.deepEqual(hydrationPatch(empty, cached), {
  calendars: [cal],
  subscriptions: [sub],
  rawEvents: [ev("e1")],
  lastFetchRange: range,
  eventsSyncState: "s9",
});

// Server truth wins: whatever the API already filled is left alone
const fetched: CalDevCacheSlice = { ...empty, calendarsLoaded: true, rawEvents: [ev("fresh")], lastFetchRange: range };
assert.deepEqual(hydrationPatch(fetched, cached), { subscriptions: [sub] });

// Events without a JMAP state cannot be delta-synced: not restored
assert.deepEqual(hydrationPatch(empty, { events: { range, state: "", events: [ev("e1")] } }), {});

console.log("caldev-cache-shape: ok");
