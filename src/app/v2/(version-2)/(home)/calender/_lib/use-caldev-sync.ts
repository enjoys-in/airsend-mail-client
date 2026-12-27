"use client";

// ============================================================================
// useCalDevSync — keeps CalDev data live for the whole app.
//
// Mount ONCE in a persistent layout (next to the mail socket). It
//   • loads the session, calendars, subscriptions and the upcoming window once,
//   • opens a single SSE stream (/jmap/eventsource) that stays open across route
//     changes, so entering the calendar page costs no API calls,
//   • on a `state` frame fetches only the delta (CalendarEvent/changes),
//   • checks for changes every 1, 5 or 15 minutes as Settings → Calendar says, in case the stream
//     missed any or can't connect, and has the server read subscribed calendars as often,
//   • resets when the signed-in account changes.
// ============================================================================

import { useEffect, useRef } from "react";
import { useAppSelector } from "@/store/hooks";
import { useFeatureAccess } from "@/hooks/use-feature-access";
import { useCalDevStore } from "./caldev-store";
import { hydrateCalDev, persistCalDev } from "./caldev-cache";
import { calendarSyncMinutes } from "./sync-interval";
import { useSettingsStore } from "@/store/settings";

/** If the stream is down, a tab regaining focus syncs at most this often. */
const FOCUS_SYNC_MIN_AGE_MS = 60_000;

export function useCalDevSync() {
  const { isLoaded, canAccessCalendar } = useFeatureAccess();
  const email = useAppSelector((s) => s.accounts?.currAccount?.email);
  const mid = useAppSelector((s) => s.accounts?.currAccount?.mid);
  const settingsReady = useSettingsStore((s) => Boolean(s.settings));
  const minutes = useSettingsStore((s) => calendarSyncMinutes(s.settings?.calender_config?.calender_sync_interval));
  const subscriptions = useCalDevStore((s) => s.subscriptions);

  // Account switch: drop the previous account's calendars/events before loading new ones.
  const lastEmail = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (lastEmail.current && email && lastEmail.current !== email) {
      useCalDevStore.getState().reset();
    }
    if (email) lastEmail.current = email;
  }, [email]);

  // Keep the account's stored copy current (caldev-cache.ts). Declared after the reset above, so a switch stops
  // writing for the previous account before its state is dropped.
  const scope = email?.trim().toLowerCase() || "";
  useEffect(() => {
    if (!isLoaded || !canAccessCalendar || !scope) return;
    return persistCalDev(scope);
  }, [isLoaded, canAccessCalendar, scope]);

  // Stored copy first (paints at once), then bootstrap + live stream while the feature is on and the account is known.
  useEffect(() => {
    if (!isLoaded || !canAccessCalendar || !email || !mid) return;
    let cancelled = false;
    const { bootstrap, stopLiveSync } = useCalDevStore.getState();
    void hydrateCalDev(email.trim().toLowerCase()).finally(() => {
      if (!cancelled) void bootstrap();
    });
    return () => {
      cancelled = true;
      stopLiveSync();
    };
  }, [isLoaded, canAccessCalendar, email, mid]);

  // Fallback when the stream can't connect (proxy, CORS, offline): catch up on focus.
  useEffect(() => {
    if (!isLoaded || !canAccessCalendar) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const st = useCalDevStore.getState();
      if (st.accountId && !st.liveConnected) st.syncEventChanges(FOCUS_SYNC_MIN_AGE_MS);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [isLoaded, canAccessCalendar]);

  // The user's own frequency. With the stream up this asks for one (usually empty) delta; without it, calendars and
  // subscriptions are read again too and the stream is tried again.
  useEffect(() => {
    if (!isLoaded || !canAccessCalendar || !settingsReady) return;
    const every = minutes * 60_000;
    const id = setInterval(() => {
      const st = useCalDevStore.getState();
      if (!st.accountId || document.visibilityState !== "visible" || !navigator.onLine) return;
      // A little under the interval, so a sync that just took its time doesn't skip the next turn
      void st.syncEventChanges(every - 10_000);
      if (!st.liveConnected) {
        void st.fetchCalendars(true);
        void st.fetchSubscriptions(true);
        st.startLiveSync();
      }
    }, every);
    return () => clearInterval(id);
  }, [isLoaded, canAccessCalendar, settingsReady, minutes]);

  // Subscribed calendars (Google, Outlook, ICS links) are read by the server: it is told the same frequency.
  useEffect(() => {
    if (!isLoaded || !canAccessCalendar || !settingsReady || subscriptions.length === 0) return;
    void useCalDevStore.getState().setSubscriptionsInterval(minutes * 60);
  }, [isLoaded, canAccessCalendar, settingsReady, minutes, subscriptions]);
}
