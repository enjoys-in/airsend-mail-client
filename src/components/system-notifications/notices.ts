// ============================================================================
// Notifications from the AirSend super admin (apiv2 modules/system-notifications): the pure parts shared by the
// webmail and h-panel — which show now, in what order, and when the next one starts or ends.
// Times are compared on the server's clock: `skewMs` (server - device) comes with every answer.
// ============================================================================

export type NoticeLevel = "info" | "success" | "warning" | "critical";

/** How the message is written: plain text (shown as text, never as HTML) or HTML (sanitized by the API when saved and
 *  again here when shown: notice-html.ts). */
export type NoticeFormat = "text" | "html";

/** "webmail": a mailbox session; "admins": an h-panel session. */
export type NoticeSide = "webmail" | "admins";

/** A notice as the API sends it to a signed-in person (GET /system-notifications, socket show). */
export interface SystemNotice {
  id: string;
  title: string;
  /** format "text": plain text (newlines kept), never rendered as HTML. format "html": HTML, sanitized again to show. */
  message: string;
  format: NoticeFormat;
  level: NoticeLevel;
  link_url: string | null;
  link_label: string | null;
  starts_at: string;
  expires_at: string | null;
  dismissible: boolean;
  created_at: string;
  updated_at: string;
}

/** Most severe first. */
export const LEVEL_RANK: Record<NoticeLevel, number> = { critical: 3, warning: 2, info: 1, success: 0 };

const t = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);

/** Most severe first, then the newest. */
export function compareNotices(a: SystemNotice, b: SystemNotice): number {
  return (
    (LEVEL_RANK[b.level] ?? 0) - (LEVEL_RANK[a.level] ?? 0) ||
    (t(b.starts_at) || 0) - (t(a.starts_at) || 0) ||
    (t(b.created_at) || 0) - (t(a.created_at) || 0)
  );
}

/** Started and not over at `now` (server time). */
export function isLive(n: SystemNotice, now: number): boolean {
  const start = t(n.starts_at);
  const end = t(n.expires_at);
  return !(start > now) && !(end <= now);
}

/** What shows at `now`: live, not dismissed, sorted. A critical notice shows even if a dismissal was recorded. */
export function visibleNotices(list: SystemNotice[], dismissed: ReadonlySet<string>, now: number): SystemNotice[] {
  return list.filter((n) => isLive(n, now) && (!dismissed.has(n.id) || !canDismiss(n))).sort(compareNotices);
}

export const canDismiss = (n: SystemNotice) => n.level !== "critical" && n.dismissible;

/** Milliseconds until the next notice starts or ends (after `now`), or null when nothing is pending. */
export function msToNextChange(list: SystemNotice[], now: number): number | null {
  let next = Infinity;
  for (const n of list) {
    for (const at of [t(n.starts_at), t(n.expires_at)]) {
      if (at > now && at < next) next = at;
    }
  }
  return Number.isFinite(next) ? next - now : null;
}

/** The list with `n` added or replaced. */
export function upsertNotice(list: SystemNotice[], n: SystemNotice): SystemNotice[] {
  const i = list.findIndex((x) => x.id === n.id);
  if (i < 0) return [...list, n];
  const copy = list.slice();
  copy[i] = n;
  return copy;
}

/** An http(s) link to open, or null (anything else is not made clickable). */
export function safeLink(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** A notice from the network, checked field by field (anything malformed is dropped). */
export function parseNotice(value: unknown): SystemNotice | null {
  const v = value as Partial<SystemNotice> | null;
  if (!v || typeof v !== "object" || typeof v.id !== "string" || typeof v.title !== "string" || typeof v.message !== "string") return null;
  const level: NoticeLevel = v.level === "success" || v.level === "warning" || v.level === "critical" ? v.level : "info";
  const str = (s: unknown) => (typeof s === "string" && s ? s : null);
  return {
    id: v.id,
    title: v.title,
    message: v.message,
    // Anything but "html" (an older API sends none) is plain text: the safe way to show it
    format: v.format === "html" ? "html" : "text",
    level,
    link_url: str(v.link_url),
    link_label: str(v.link_label),
    starts_at: str(v.starts_at) ?? new Date(0).toISOString(),
    expires_at: str(v.expires_at),
    dismissible: level !== "critical" && v.dismissible !== false,
    created_at: str(v.created_at) ?? new Date(0).toISOString(),
    updated_at: str(v.updated_at) ?? new Date(0).toISOString(),
  };
}
