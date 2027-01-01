// ============================================================================
// Super admin: the notifications AirSend sends to webmail users and h-panel admins (apiv2 modules/system-notifications).
//
//   GET    /api/v1/admin/super/system-notifications?filter=all|active|scheduled|past → NoticeAdmin[]
//   POST   /api/v1/admin/super/system-notifications          NoticeInput → NoticeAdmin
//   PATCH  /api/v1/admin/super/system-notifications/:id      Partial<NoticeInput> → NoticeAdmin
//   POST   /api/v1/admin/super/system-notifications/:id/end  → NoticeAdmin
//   DELETE /api/v1/admin/super/system-notifications/:id      → null
// Each change is pushed to the audience at once over the /notices socket.
// ============================================================================

import { isAxiosError } from "axios";
import { instance } from "@/lib/api/api.instance";
import type { NoticeLevel, SystemNotice } from "@/components/system-notifications/notices";

export type NoticeAudience = "all" | "webmail" | "admins";
export type NoticeStatus = "scheduled" | "active" | "ended" | "deleted";
export type NoticeFilter = "all" | "active" | "scheduled" | "past";

export interface NoticeAdmin extends SystemNotice {
  audience: NoticeAudience;
  scope_domain: string | null;
  scope_org_id: number | null;
  scope_org_name: string | null;
  created_by: string | null;
  updated_by: string | null;
  deleted_at: string | null;
  status: NoticeStatus;
  dismissed_count: number;
}

export interface NoticeInput {
  title: string;
  message: string;
  level: NoticeLevel;
  link_url: string | null;
  link_label: string | null;
  audience: NoticeAudience;
  scope_domain: string | null;
  scope_org_id: number | null;
  starts_at: string | null;
  expires_at: string | null;
  dismissible: boolean;
}

/** The limits the API enforces (SystemNotifications.pure.ts NOTICE_LIMITS). */
export const NOTICE_LIMITS = { title: 120, message: 1000, linkLabel: 40 } as const;

const BASE = "/api/v1/admin/super/system-notifications";

export class NoticeApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(run: () => Promise<{ data: any }>, fallback: string): Promise<T> {
  try {
    const { data } = await run();
    if (!data?.success) throw new NoticeApiError(data?.message || fallback, 200);
    return data.result as T;
  } catch (e) {
    if (e instanceof NoticeApiError) throw e;
    if (isAxiosError(e)) {
      throw new NoticeApiError((e.response?.data as { message?: string } | undefined)?.message || fallback, e.response?.status ?? 0);
    }
    throw new NoticeApiError(e instanceof Error ? e.message : fallback, 0);
  }
}

export const noticesAdminApi = {
  list: (filter: NoticeFilter = "all") =>
    call<NoticeAdmin[]>(() => instance.get(BASE, { params: { filter }, cachePolicy: "no-store" }), "Could not load notifications"),
  create: (input: NoticeInput) => call<NoticeAdmin>(() => instance.post(BASE, input), "Could not send the notification"),
  update: (id: string, input: Partial<NoticeInput>) =>
    call<NoticeAdmin>(() => instance.patch(`${BASE}/${encodeURIComponent(id)}`, input), "Could not update the notification"),
  end: (id: string) => call<NoticeAdmin>(() => instance.post(`${BASE}/${encodeURIComponent(id)}/end`, {}), "Could not end the notification"),
  remove: (id: string) => call<null>(() => instance.delete(`${BASE}/${encodeURIComponent(id)}`), "Could not delete the notification"),
};
