// ============================================================================
// The signed-in person's notifications from the super admin.
//
//   webmail  GET  /api/v1/system-notifications               → { notifications, dismissed_ids, server_time }
//            POST /api/v1/system-notifications/:id/dismiss
//   h-panel  GET  /api/v1/admin/system-notifications          (same, for admins)
//            POST /api/v1/admin/system-notifications/:id/dismiss
//
// A 404 means the API has no such route: nothing about these notifications shows.
// ============================================================================

import { isAxiosError } from "axios";
import { instance } from "@/lib/api/api.instance";
import { parseNotice, type NoticeSide, type SystemNotice } from "./notices";

const base = (side: NoticeSide) => (side === "admins" ? "/api/v1/admin/system-notifications" : "/api/v1/system-notifications");

export interface NoticesAnswer {
  notifications: SystemNotice[];
  dismissedIds: string[];
  /** Server time minus device time, in ms. */
  skewMs: number;
}

/** null: the API has no notifications (404). Throws on other failures. */
export async function fetchNotices(side: NoticeSide): Promise<NoticesAnswer | null> {
  try {
    const { data } = await instance.get(base(side), { cachePolicy: "no-store" });
    if (!data?.success) throw new Error(data?.message || "Could not load notifications");
    const result = data.result ?? {};
    const serverTime = Date.parse(result.server_time);
    return {
      notifications: (Array.isArray(result.notifications) ? result.notifications : [])
        .map(parseNotice)
        .filter((n: SystemNotice | null): n is SystemNotice => n !== null),
      dismissedIds: Array.isArray(result.dismissed_ids) ? result.dismissed_ids.filter((x: unknown) => typeof x === "string") : [],
      skewMs: Number.isFinite(serverTime) ? serverTime - Date.now() : 0,
    };
  } catch (e) {
    if (isAxiosError(e) && e.response?.status === 404) return null;
    throw e;
  }
}

export async function dismissNoticeRequest(side: NoticeSide, id: string): Promise<void> {
  try {
    const { data } = await instance.post(`${base(side)}/${encodeURIComponent(id)}/dismiss`, {}, { cachePolicy: "no-store" });
    if (!data?.success) throw new Error(data?.message || "Could not dismiss the notification");
  } catch (e) {
    const message = isAxiosError(e) ? (e.response?.data as { message?: string } | undefined)?.message : undefined;
    throw new Error(message || (e instanceof Error ? e.message : "Could not dismiss the notification"));
  }
}
