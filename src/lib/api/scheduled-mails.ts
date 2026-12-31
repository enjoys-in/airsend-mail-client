/**
 * Scheduled mail (apiv2): mail sent with settings.is_scheduled waits on the server until its time.
 * It is a view of its own, not a mail folder: never read it through get-mails.
 *
 *   GET   /api/v1/scheduled-mails                      → { items }, soonest first
 *   POST  /api/v1/scheduled-mails/:message_id/cancel   → { draft: { message_id, uid, attachments, inline_attachments } }
 *         (back to Drafts with its uploads; an older API answers without the two lists and keeps no attachments)
 *   PATCH /api/v1/scheduled-mails/:message_id          { is_scheduled: ISO | null } → { item } (null: send now)
 */
import { isAxiosError } from "axios";
import { instance } from "./api.instance";
import { accountScope, cacheKey, revalidate, type Fetcher } from "@/lib/cache";
import { getActiveMailbox } from "./mailbox-context";

export type ScheduledStatus = "scheduled" | "sending" | "failed";

export interface ScheduledMail {
  message_id: string;
  from: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  /** ISO time it goes out. */
  scheduled_at: string;
  created_at: string;
  status: ScheduledStatus;
}

/** What the list query holds: `unavailable` when the API has no scheduled-mail routes (404). */
export interface ScheduledMailsState {
  unavailable: boolean;
  items: ScheduledMail[];
}

/** A request the server refused, with its message (e.g. the From is no longer allowed, 403). */
export class ScheduledMailError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

const NS = "mail:scheduled";

/** Cache key of the list: per signed-in account and the mailbox the requests go to (a shared one, or ""). */
export function scheduledMailsKey(account: string | null | undefined, mailbox: string | null | undefined): string | null {
  return account ? cacheKey(account, NS, { mailbox: (mailbox ?? "").toLowerCase() }) : null;
}

export const fetchScheduledMails: Fetcher<ScheduledMailsState> = async () => {
  try {
    const { data } = await instance.get("/api/v1/scheduled-mails", { cachePolicy: "no-store" });
    if (data && data.success === false) throw new ScheduledMailError(data.message || "Could not load scheduled mail", 200);
    const items = (data?.result?.items ?? data?.items ?? []) as ScheduledMail[];
    return { unavailable: false, items: Array.isArray(items) ? items : [] };
  } catch (e) {
    // An API without the routes: the view is hidden.
    if (isAxiosError(e) && e.response?.status === 404) return { unavailable: true, items: [] };
    throw e;
  }
};

/** Ask the API for the list again (after scheduling, cancelling or rescheduling). */
export function refreshScheduledMails(): Promise<unknown> {
  const key = scheduledMailsKey(accountScope(), getActiveMailbox());
  return key ? revalidate(key, fetchScheduledMails).catch(() => undefined) : Promise.resolve();
}

function refusal(e: unknown, fallback: string): ScheduledMailError {
  if (isAxiosError(e)) {
    const status = e.response?.status ?? 0;
    const body = e.response?.data as { message?: string; result?: unknown } | undefined;
    const listed = Array.isArray(body?.result) ? (body!.result as string[]).join(" ") : "";
    if (status === 403) return new ScheduledMailError(body?.message || "This mailbox may no longer send from that address. Cancel it and send it from another address.", 403);
    return new ScheduledMailError(listed || body?.message || fallback, status);
  }
  return new ScheduledMailError(e instanceof Error ? e.message : fallback, 0);
}

/** An upload the draft kept (attachment_links id), as the composer re-attaches it. */
export interface KeptAttachment {
  file_id: string;
  filename: string;
  contentType: string;
  size: number;
}

/** An upload the draft's HTML shows as <img src="cid:…">. */
export interface KeptInlineImage extends KeptAttachment {
  cid: string;
}

export interface CancelledDraft {
  message_id: string;
  uid: string;
  /** false on an older API: the draft lost its attachments and inline images. */
  kept: boolean;
  attachments: KeptAttachment[];
  inline_attachments: KeptInlineImage[];
  /** The priority it was scheduled with (an older API sends none: normal). */
  priority: "high" | "normal" | "low";
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CID_RE = /^[A-Za-z0-9][A-Za-z0-9._+@-]{0,127}$/;

function keptList<T extends KeptAttachment>(raw: unknown, withCid: boolean): T[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((a) => a && UUID_RE.test(String(a.file_id)) && (!withCid || CID_RE.test(String(a.cid))))
    .map((a) => ({
      file_id: String(a.file_id),
      filename: String(a.filename || "attachment"),
      contentType: String(a.contentType || "application/octet-stream"),
      size: Number(a.size) || 0,
      ...(withCid ? { cid: String(a.cid) } : {}),
    })) as T[];
}

/** Whether this API keeps a cancelled mail's attachments: null until a cancel told. */
let keepsAttachments: boolean | null = null;
export const scheduledCancelKeepsAttachments = () => keepsAttachments;

/** Stops a scheduled mail; it goes back to Drafts with its attachments and inline images (an older API drops them). */
export async function cancelScheduledMail(messageId: string): Promise<CancelledDraft> {
  try {
    const { data } = await instance.post(`/api/v1/scheduled-mails/${encodeURIComponent(messageId)}/cancel`);
    if (!data?.success || !data?.result?.draft) throw new ScheduledMailError(data?.message || "It is already being sent and cannot be cancelled.", 200);
    const draft = data.result.draft;
    const kept = Array.isArray(draft.attachments) && Array.isArray(draft.inline_attachments);
    keepsAttachments = kept;
    return {
      message_id: String(draft.message_id),
      uid: String(draft.uid ?? ""),
      kept,
      attachments: keptList<KeptAttachment>(draft.attachments, false),
      inline_attachments: keptList<KeptInlineImage>(draft.inline_attachments, true),
      priority: draft.priority === "high" || draft.priority === "low" ? draft.priority : "normal",
    };
  } catch (e) {
    throw e instanceof ScheduledMailError ? e : refusal(e, "Could not cancel the scheduled mail");
  }
}

/** Moves a scheduled mail to `when`, or sends it now (null). */
export async function rescheduleMail(messageId: string, when: Date | null): Promise<ScheduledMail | null> {
  try {
    const { data } = await instance.patch(`/api/v1/scheduled-mails/${encodeURIComponent(messageId)}`, {
      is_scheduled: when ? when.toISOString() : null,
    });
    if (!data?.success) throw new ScheduledMailError(data?.message || "Could not change the send time", 200);
    return (data.result?.item ?? null) as ScheduledMail | null;
  } catch (e) {
    throw e instanceof ScheduledMailError ? e : refusal(e, "Could not change the send time");
  }
}
