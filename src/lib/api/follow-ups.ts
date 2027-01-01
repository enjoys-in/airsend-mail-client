/**
 * Follow-ups ("Remind me if no reply") of the active mailbox.
 *
 *   GET    /api/v1/follow-ups?status=active|done   → FollowUpView[] (active: waiting, due, sending, failed; done: replied, auto_sent)
 *   POST   /api/v1/follow-ups {message_id, remind_in_days | remind_at, auto_message?, to?, cc?} → FollowUpView (a mail in Sent)
 *   PATCH  /api/v1/follow-ups/:id {remind_in_days | remind_at, auto_message?} → FollowUpView ("" removes the auto message)
 *   DELETE /api/v1/follow-ups/:id → null
 *   With a send: POST /send-mail settings.follow_up {remind_in_days | remind_at, auto_message?}
 * Socket (/mail): follow_up.changed | due | replied | sent | failed, each with { id }.
 */
import { accountScope, cacheKey, revalidate, type Fetcher } from "@/lib/cache";
import { getActiveMailbox } from "./mailbox-context";
import { toolCall, toolList } from "./mail-tools";

export type FollowUpStatus = "waiting" | "sending" | "due" | "auto_sent" | "replied" | "failed";

export interface FollowUpView {
  id: string;
  message_id: string;
  header_id: string;
  thread_id: string | null;
  subject: string;
  to: string[];
  cc: string[];
  remind_at: string;
  status: FollowUpStatus;
  auto_message: string | null;
  auto_message_id: string | null;
  replied_at: string | null;
  notified_at: string | null;
  error: string | null;
  created_by: string | null;
  created_at: string;
}

/** When to remind: days from the send (fractional allowed, 1..90) or an exact time. */
export type FollowUpWhen = { remind_in_days: number } | { remind_at: string };

/** What goes in settings.follow_up of a send. */
export type FollowUpSetting = FollowUpWhen & { auto_message?: string };

export interface FollowUpsState {
  /** The API has no follow-up routes (404): nothing about follow-ups shows. */
  unavailable: boolean;
  active: FollowUpView[];
  done: FollowUpView[];
}

/** The quick choices the composer and the dialogs offer. */
export const FOLLOW_UP_DAYS = [1, 2, 3, 5, 7] as const;

const NS = "mail:follow-ups";

export function followUpsKey(account: string | null | undefined, mailbox: string | null | undefined): string | null {
  return account ? cacheKey(account, NS, { mailbox: (mailbox ?? "").toLowerCase() }) : null;
}

export const fetchFollowUps: Fetcher<FollowUpsState> = async () => {
  const [active, done] = await Promise.all([
    toolList<FollowUpView>("/follow-ups?status=active", "Could not load follow-ups"),
    toolList<FollowUpView>("/follow-ups?status=done", "Could not load follow-ups"),
  ]);
  if (active === null) return { unavailable: true, active: [], done: [] };
  const byTime = (a: FollowUpView, b: FollowUpView) => a.remind_at.localeCompare(b.remind_at);
  return { unavailable: false, active: [...active].sort(byTime), done: done ?? [] };
};

/** Ask the API for the list again (after a change, or a socket event). */
export function refreshFollowUps(): Promise<unknown> {
  const key = followUpsKey(accountScope(), getActiveMailbox());
  return key ? revalidate(key, fetchFollowUps).catch(() => undefined) : Promise.resolve();
}

export function createFollowUp(input: { message_id: string; auto_message?: string; to?: string[]; cc?: string[] } & FollowUpWhen): Promise<FollowUpView> {
  return toolCall<FollowUpView>("post", "/follow-ups", input, "Could not set the reminder");
}

export function updateFollowUp(id: string, input: { remind_in_days?: number; remind_at?: string; auto_message?: string }): Promise<FollowUpView> {
  return toolCall<FollowUpView>("patch", `/follow-ups/${encodeURIComponent(id)}`, input, "Could not change the follow-up");
}

export function removeFollowUp(id: string): Promise<null> {
  return toolCall<null>("delete", `/follow-ups/${encodeURIComponent(id)}`, undefined, "Could not stop the follow-up");
}

/** Plain text typed for an auto message, as HTML (HTML typed as such is kept). */
export function autoMessageHtml(text: string): string {
  const t = text.trim();
  if (!t) return "";
  if (/^<[a-z][\s\S]*>$/i.test(t)) return t;
  const esc = t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc
    .split(/\n{2,}/)
    .map((p) => `<p>${p.split("\n").join("<br>")}</p>`)
    .join("");
}

/** An auto message's HTML as text for the edit box. */
export function autoMessageText(html: string | null | undefined): string {
  if (!html) return "";
  // Only our own simple markup turns back into text; anything richer is edited as HTML.
  if (/<(?!\/?(p|br)\b)[a-z]/i.test(html)) return html;
  return html
    .replace(/<\/p>\s*<p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?p>/gi, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** "Fri, Jan 8, 9:00 AM" (today: the time only). */
export function followUpTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const sameDay = d.toDateString() === new Date().toDateString();
  return d.toLocaleString(undefined, sameDay ? { hour: "numeric", minute: "2-digit" } : { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
