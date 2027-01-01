"use client";

// ============================================================================
// The notifications of the signed-in person (one session per page: webmail or h-panel), read by the banner and by
// the Notifications menu of the top bar. SystemNoticesSync fills it (load, socket, timers).
// ============================================================================

import { useMemo } from "react";
import { create } from "zustand";
import { toast } from "sonner";
import { dismissNoticeRequest } from "./api";
import { canDismiss, upsertNotice, visibleNotices, type NoticeSide, type SystemNotice } from "./notices";

interface NoticesState {
  side: NoticeSide | null;
  /** The API has no notifications (404): nothing shows. */
  unavailable: boolean;
  notices: SystemNotice[];
  dismissed: ReadonlySet<string>;
  /** Server time minus device time, in ms. */
  skewMs: number;
  /** Bumped when a notice starts or ends, so what shows is worked out again. */
  tick: number;
  reset: (side: NoticeSide | null) => void;
  loaded: (side: NoticeSide, notices: SystemNotice[], dismissedIds: string[], skewMs: number) => void;
  setUnavailable: () => void;
  show: (notice: SystemNotice, skewMs?: number) => void;
  remove: (id: string) => void;
  markDismissed: (id: string) => void;
  unmarkDismissed: (id: string) => void;
  bump: () => void;
}

export const useNoticesStore = create<NoticesState>((set) => ({
  side: null,
  unavailable: false,
  notices: [],
  dismissed: new Set(),
  skewMs: 0,
  tick: 0,
  reset: (side) => set({ side, unavailable: false, notices: [], dismissed: new Set(), skewMs: 0 }),
  loaded: (side, notices, dismissedIds, skewMs) =>
    set((s) => (s.side === side ? { notices, dismissed: new Set(dismissedIds), skewMs, unavailable: false } : {})),
  setUnavailable: () => set({ unavailable: true, notices: [] }),
  show: (notice, skewMs) =>
    set((s) => ({ notices: upsertNotice(s.notices, notice), ...(skewMs !== undefined ? { skewMs } : {}) })),
  remove: (id) => set((s) => ({ notices: s.notices.filter((n) => n.id !== id) })),
  markDismissed: (id) => set((s) => ({ dismissed: new Set([...s.dismissed, id]) })),
  unmarkDismissed: (id) =>
    set((s) => {
      const next = new Set(s.dismissed);
      next.delete(id);
      return { dismissed: next };
    }),
  bump: () => set((s) => ({ tick: s.tick + 1 })),
}));

/** Server time now, as this device best knows it. */
export const serverNow = () => Date.now() + useNoticesStore.getState().skewMs;

/** What shows now: live, not dismissed, most severe and newest first. */
export function useVisibleNotices(): SystemNotice[] {
  const notices = useNoticesStore((s) => s.notices);
  const dismissed = useNoticesStore((s) => s.dismissed);
  const skewMs = useNoticesStore((s) => s.skewMs);
  const tick = useNoticesStore((s) => s.tick);
  const unavailable = useNoticesStore((s) => s.unavailable);
  return useMemo(
    () => (unavailable ? [] : visibleNotices(notices, dismissed, Date.now() + skewMs)),
    // tick: a start or end time passed
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notices, dismissed, skewMs, tick, unavailable],
  );
}

/** Close a notice here at once and for this person everywhere (the server tells their other devices). */
export async function dismissNotice(notice: SystemNotice): Promise<void> {
  const { side, markDismissed, unmarkDismissed } = useNoticesStore.getState();
  if (!side || !canDismiss(notice)) return;
  markDismissed(notice.id);
  try {
    await dismissNoticeRequest(side, notice.id);
  } catch (e) {
    unmarkDismissed(notice.id);
    toast.error(e instanceof Error ? e.message : "Could not dismiss the notification");
  }
}
