"use client";

// ============================================================================
// Keeps the notices store (store.ts) in step with the server for the signed-in person:
//  - loads them when a session starts (offline people get theirs here), again after the socket reconnects, every
//    REFRESH_MS, and when the tab comes back after a while;
//  - listens on the /notices socket namespace (same connection as /mail where both are open): show, remove, dismissed;
//  - shows a scheduled notice at its starts_at and hides one at its expires_at, with no reload (one timer to the next
//    start or end, on the server's clock).
// Mounted once per shell: the webmail layout (side "webmail") and the h-panel layout (side "admins").
// ============================================================================

import { useEffect } from "react";
import Cookies from "js-cookie";
import { io, type Socket } from "socket.io-client";
import { __config } from "@/constants/config";
import { readAccessToken } from "@/lib/api/access-token";
import { fetchNotices } from "./api";
import { msToNextChange, parseNotice, type NoticeSide } from "./notices";
import { serverNow, useNoticesStore } from "./store";

const EVENTS = {
  SHOW: "system_notification.show",
  REMOVE: "system_notification.remove",
  DISMISSED: "system_notification.dismissed",
} as const;

const REFRESH_MS = 15 * 60_000;
/** Back in the tab after at least this long: load again. */
const STALE_MS = 5 * 60_000;
/** The longest a timer waits (setTimeout's limit is ~24.8 days; a shorter wait also corrects a drifting clock). */
const MAX_TIMER_MS = 60 * 60_000;

function tokenFor(side: NoticeSide): string {
  if (typeof window === "undefined") return "";
  if (side === "admins") return Cookies.get("admin_access_token") || localStorage.getItem("admin_access_token") || "";
  return readAccessToken();
}

// One socket per side for the page's life (creating the same namespace twice would open a second connection)
const sockets: Partial<Record<NoticeSide, Socket>> = {};
function socketFor(side: NoticeSide): Socket {
  return (sockets[side] ??= io(`${__config.APP.BASE_URL!}/notices`, {
    // Read on every (re)connect: the current token
    auth: (cb) => cb({ token: tokenFor(side), side }),
    autoConnect: false,
    reconnection: true,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 30_000,
    transports: ["websocket", "polling"],
  }));
}

export default function SystemNoticesSync({ side, identity }: { side: NoticeSide; identity: string | null | undefined }) {
  useEffect(() => {
    if (!identity) return;
    const store = useNoticesStore.getState();
    store.reset(side);
    let stopped = false;
    let lastLoad = 0;
    let unavailable = false;

    const load = async () => {
      lastLoad = Date.now();
      try {
        const answer = await fetchNotices(side);
        if (stopped) return;
        if (!answer) {
          unavailable = true;
          useNoticesStore.getState().setUnavailable();
          socket.disconnect();
          return;
        }
        useNoticesStore.getState().loaded(side, answer.notifications, answer.dismissedIds, answer.skewMs);
        if (!socket.connected) socket.connect();
      } catch {
        // Offline or the API is down: the next refresh tries again
      }
    };

    const socket = socketFor(side);
    let connectedBefore = false;
    const onConnect = () => {
      // A reconnect: whatever was sent meanwhile is loaded
      if (connectedBefore) void load();
      connectedBefore = true;
    };
    const onShow = (payload: { notification?: unknown; server_time?: string }) => {
      const notice = parseNotice(payload?.notification);
      if (!notice) return;
      const serverTime = Date.parse(payload?.server_time ?? "");
      const s = useNoticesStore.getState();
      // Dismissed here or on another device: stays closed (a critical one still shows: visibleNotices)
      s.show(notice, Number.isFinite(serverTime) ? serverTime - Date.now() : undefined);
    };
    const onRemove = (payload: { id?: string }) => {
      if (typeof payload?.id === "string") useNoticesStore.getState().remove(payload.id);
    };
    const onDismissed = (payload: { id?: string }) => {
      if (typeof payload?.id === "string") useNoticesStore.getState().markDismissed(payload.id);
    };
    socket.on("connect", onConnect);
    socket.on(EVENTS.SHOW, onShow);
    socket.on(EVENTS.REMOVE, onRemove);
    socket.on(EVENTS.DISMISSED, onDismissed);

    void load();

    // A notice starts or ends: work out what shows again (one timer, to the next change)
    let changeTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleNext = () => {
      if (changeTimer) clearTimeout(changeTimer);
      const wait = msToNextChange(useNoticesStore.getState().notices, serverNow());
      changeTimer = setTimeout(() => {
        useNoticesStore.getState().bump();
        scheduleNext();
      }, Math.min(Math.max(wait ?? MAX_TIMER_MS, 0) + 250, MAX_TIMER_MS));
    };
    scheduleNext();
    const unsubscribe = useNoticesStore.subscribe((s, prev) => {
      if (s.notices !== prev.notices || s.skewMs !== prev.skewMs) scheduleNext();
    });

    const refresh = setInterval(() => {
      if (!unavailable) void load();
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState !== "visible" || unavailable) return;
      useNoticesStore.getState().bump();
      // Back after a while, or the socket gave up (e.g. a refused handshake is not retried by socket.io)
      if (Date.now() - lastLoad > STALE_MS || !socket.connected) void load();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      if (changeTimer) clearTimeout(changeTimer);
      clearInterval(refresh);
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      socket.off("connect", onConnect);
      socket.off(EVENTS.SHOW, onShow);
      socket.off(EVENTS.REMOVE, onRemove);
      socket.off(EVENTS.DISMISSED, onDismissed);
      socket.disconnect();
      useNoticesStore.getState().reset(null);
    };
  }, [side, identity]);

  return null;
}
