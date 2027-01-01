/**
 * Mail merge: one personal message per recipient, sent from the mailbox at a steady pace, each with an unsubscribe
 * link; they count toward the daily sending limit.
 *
 *   POST /api/v1/mail-merges/preview {subject, html, csv | recipients, from?, index?} → MergePreview
 *   POST /api/v1/mail-merges {name?, subject, html, csv | recipients, from?, per_minute?} → MergeView
 *        (refused with result {missing_fields} when a recipient lacks a field used without a fallback)
 *   GET  /api/v1/mail-merges → MergeView[];  GET /api/v1/mail-merges/:id → MergeDetail
 *   POST /api/v1/mail-merges/:id/pause | resume | cancel → MergeView
 * Socket (/mail): mail_merge.changed, mail_merge.progress, each with { id }.
 */
import { accountScope, cacheKey, revalidate, type Fetcher } from "@/lib/cache";
import { getActiveMailbox } from "./mailbox-context";
import { toolCall, toolList } from "./mail-tools";

export type MergeStatus = "sending" | "paused" | "done" | "cancelled";
export type MergeRecipientStatus = "pending" | "sent" | "skipped" | "failed";

export interface MergeView {
  id: string;
  name: string;
  from: string;
  subject: string;
  status: MergeStatus;
  total: number;
  sent: number;
  skipped: number;
  failed: number;
  pending: number;
  per_minute: number;
  next_run_at: string | null;
  error: string | null;
  created_by: string | null;
  created_at: string;
  finished_at: string | null;
}

export interface MergeDetail extends MergeView {
  html: string;
  recipients: { email: string; status: MergeRecipientStatus; message_id: string | null; error: string | null; sent_at: string | null }[];
}

export interface MissingFields {
  email: string;
  fields: string[];
}

export interface MergePreview {
  from: string;
  fields: string[];
  total: number;
  sendable: number;
  invalid: { row: number; value: string }[];
  invalid_count: number;
  duplicates: number;
  excluded: { email: string; reason: "unsubscribed" | "bounced" }[];
  missing_fields: MissingFields[];
  missing_count: number;
  sample: { index: number; email: string; subject: string; html: string; missing: string[]; excluded: "unsubscribed" | "bounced" | null } | null;
  limits: {
    max_recipients: number;
    max_per_minute: number;
    active_merges: number;
    max_active_merges: number;
    daily_limit: number | null;
    sendable_today: number | null;
  };
}

export interface MergeInput {
  name?: string;
  subject: string;
  html: string;
  csv: string;
  from?: string;
  per_minute?: number;
}

export interface MergesState {
  /** The API has no merge routes (404). */
  unavailable: boolean;
  items: MergeView[];
}

const NS = "mail:merges";

export function mergesKey(account: string | null | undefined, mailbox: string | null | undefined): string | null {
  return account ? cacheKey(account, NS, { mailbox: (mailbox ?? "").toLowerCase() }) : null;
}

export const fetchMerges: Fetcher<MergesState> = async () => {
  const items = await toolList<MergeView>("/mail-merges", "Could not load mail merges");
  if (items === null) return { unavailable: true, items: [] };
  return { unavailable: false, items: [...items].sort((a, b) => b.created_at.localeCompare(a.created_at)) };
};

export function refreshMerges(): Promise<unknown> {
  const key = mergesKey(accountScope(), getActiveMailbox());
  return key ? revalidate(key, fetchMerges).catch(() => undefined) : Promise.resolve();
}

export function previewMerge(input: Omit<MergeInput, "name" | "per_minute"> & { index?: number }): Promise<MergePreview> {
  return toolCall<MergePreview>("post", "/mail-merges/preview", input, "Could not preview the mail merge");
}

export async function startMerge(input: MergeInput): Promise<MergeView> {
  const merge = await toolCall<MergeView>("post", "/mail-merges", input, "Could not start the mail merge");
  void refreshMerges();
  return merge;
}

export function getMerge(id: string): Promise<MergeDetail> {
  return toolCall<MergeDetail>("get", `/mail-merges/${encodeURIComponent(id)}`, undefined, "Could not load the mail merge");
}

export async function controlMerge(id: string, action: "pause" | "resume" | "cancel"): Promise<MergeView> {
  const merge = await toolCall<MergeView>("post", `/mail-merges/${encodeURIComponent(id)}/${action}`, {}, `Could not ${action} the mail merge`);
  void refreshMerges();
  return merge;
}
