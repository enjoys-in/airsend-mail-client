// ============================================================================
// Super admin: the notifications AirSend sends to webmail users and h-panel admins (apiv2 modules/system-notifications).
//
//   GET    /api/v1/admin/super/system-notifications?filter=all|active|scheduled|past → NoticeAdmin[]
//   GET    /api/v1/admin/super/system-notifications/:id      → NoticeAdmin
//   POST   /api/v1/admin/super/system-notifications          NoticeInput → NoticeAdmin
//   PATCH  /api/v1/admin/super/system-notifications/:id      Partial<NoticeInput> → NoticeAdmin
//   POST   /api/v1/admin/super/system-notifications/:id/end  → NoticeAdmin
//   DELETE /api/v1/admin/super/system-notifications/:id      → null
// Each change is pushed to the audience at once over the /notices socket.
// ============================================================================

import { isAxiosError } from "axios";
import { instance } from "@/lib/api/api.instance";
import type { NoticeFormat, NoticeLevel, SystemNotice } from "@/components/system-notifications/notices";

/** "persisted": kept, in the strip and the Notifications menu. "broadcast": a one-off browser push to every browser of
 *  signed-in users who allowed notifications; in nobody's strip or menu, plain text only. */
export type NoticeKind = "persisted" | "broadcast";
/** "users": only the emails in target_emails. */
export type NoticeAudience = "all" | "webmail" | "admins" | "users";
/** "sent": a broadcast that went out. */
export type NoticeStatus = "scheduled" | "active" | "ended" | "sent" | "deleted";

/** What a broadcast reached: browsers targeted, pushes accepted, refused, and gone subscriptions removed. */
export interface BroadcastResult {
  targeted: number;
  sent: number;
  failed: number;
  removed: number;
}
export type NoticeFilter = "all" | "active" | "scheduled" | "past";

export interface NoticeAdmin extends SystemNotice {
  kind: NoticeKind;
  audience: NoticeAudience;
  target_emails: string[] | null;
  sent_at: string | null;
  delivery: BroadcastResult | null;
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
  kind: NoticeKind;
  title: string;
  /** Plain text, or HTML when format is "html" (the API sanitizes it with an allow-list when saving). */
  message: string;
  format: NoticeFormat;
  level: NoticeLevel;
  link_url: string | null;
  link_label: string | null;
  audience: NoticeAudience;
  target_emails: string[] | null;
  scope_domain: string | null;
  scope_org_id: number | null;
  starts_at: string | null;
  expires_at: string | null;
  dismissible: boolean;
}

/** The limits the API enforces (SystemNotifications.pure.ts NOTICE_LIMITS). */
export const NOTICE_LIMITS = { title: 120, message: 1000, html: 10000, linkLabel: 40, targets: 100 } as const;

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
  get: (id: string) =>
    call<NoticeAdmin>(() => instance.get(`${BASE}/${encodeURIComponent(id)}`, { cachePolicy: "no-store" }), "Could not load the notification"),
  create: (input: NoticeInput) => call<NoticeAdmin>(() => instance.post(BASE, input), "Could not send the notification"),
  update: (id: string, input: Partial<NoticeInput>) =>
    call<NoticeAdmin>(() => instance.patch(`${BASE}/${encodeURIComponent(id)}`, input), "Could not update the notification"),
  end: (id: string) => call<NoticeAdmin>(() => instance.post(`${BASE}/${encodeURIComponent(id)}/end`, {}), "Could not end the notification"),
  remove: (id: string) => call<null>(() => instance.delete(`${BASE}/${encodeURIComponent(id)}`), "Could not delete the notification"),
};

// ── Lookups for the editor's pickers (apiv2 modules/admin/SuperAdminLookup.ts, super admin only) ──────────────────────
//   GET  /api/v1/admin/super/lookup/domains?q=&limit=        DomainOption[]
//   GET  /api/v1/admin/super/lookup/orgs?q=&limit=           OrgOption[]
//   GET  /api/v1/admin/super/lookup/people?q=&side=&limit=   PersonOption[] (tenants and/or mailboxes)
//   POST /api/v1/admin/super/lookup/people/resolve {emails}  { found: PersonOption[], missing: string[] }

/** A domain: its name (the value), its owner (the tenant) and its organization. */
export interface DomainOption {
  domain: string;
  owner_email: string | null;
  owner_name: string | null;
  org_id: number | null;
  org_name: string | null;
}

/** An organization: its id (the value) and name (the label). */
export interface OrgOption {
  id: number;
  name: string;
  owner_email: string | null;
  domains: number;
}

/** "tenant": an h-panel admin; "mailbox": a webmail user. An admin's own mailbox is both. */
export type PersonKind = "tenant" | "mailbox";

export interface PersonOption {
  email: string;
  name: string | null;
  kinds: PersonKind[];
  domain: string | null;
}

/** Who "specific people" are searched among. */
export type PeopleSide = "all" | "admins" | "webmail";

/** The API answers mailboxes from this many characters (the big list). */
export const MAILBOX_MIN_QUERY = 2;
/** Results a picker asks for. */
export const LOOKUP_RESULTS = 20;

const LOOKUP = "/api/v1/admin/super/lookup";

const lookup = <T>(path: string, params: Record<string, string | number>, signal?: AbortSignal) =>
  call<T>(() => instance.get(`${LOOKUP}${path}`, { params: { limit: LOOKUP_RESULTS, ...params }, cachePolicy: "no-store", signal }), "Could not search");

export const lookupApi = {
  domains: (q: string, signal?: AbortSignal) => lookup<DomainOption[]>("/domains", { q }, signal),
  orgs: (q: string, signal?: AbortSignal) => lookup<OrgOption[]>("/orgs", { q }, signal),
  people: (q: string, side: PeopleSide, signal?: AbortSignal) => lookup<PersonOption[]>("/people", { q, side }, signal),
  resolvePeople: (emails: string[]) =>
    call<{ found: PersonOption[]; missing: string[] }>(() => instance.post(`${LOOKUP}/people/resolve`, { emails }), "Could not check the emails"),
};
