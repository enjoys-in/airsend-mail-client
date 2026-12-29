// Support contact: where help requests go. Signed in, a request becomes a ticket on the API (POST
// /api/v1/support/tickets: files, a ref like AS-1234, a status under My tickets). Signed out, or on an API without
// tickets (404), it goes to POST /api/v1/support/contact, which mails it to the support address (no sign-in, no
// files, nothing stored). The old external service (https://airsend.in/api/support) is gone.

import { isAxiosError } from "axios";
import { instance } from "@/lib/api/api.instance";

export const SUPPORT_EMAIL = "mullayam06@outlook.com";

// ── Tickets (apiv2 src/modules/support) ──────────────────────────────────────────────────────────────────────────

export type TicketType = "contact" | "billing" | "feature" | "bug" | "dns" | "human" | "other";
export type TicketStatus = "open" | "answered" | "closed";

export interface SupportTicket {
  id: string;
  /** Public ref, e.g. AS-1234. */
  ref: string;
  type: TicketType;
  category: string | null;
  subject: string;
  description: string;
  status: TicketStatus;
  replies: { body: string; at: string }[];
  attachments: { id: string; filename: string; content_type: string; size: number }[];
  created_at: string;
  updated_at: string;
  answered_at: string | null;
  closed_at: string | null;
  /** The account's satisfaction rating of the answer, once given (an older API leaves it out). */
  rating?: { score: number; comment: string | null; at: string } | null;
}

/** What a ticket carries about where it came from (support-context.ts); never cookies, tokens or message contents. */
export interface TicketContext {
  version?: string;
  route?: string;
  browser?: string;
  os?: string;
  language?: string;
  org?: string;
}

export interface TicketRequest {
  type: TicketType;
  category?: string;
  subject: string;
  description: string;
  replyTo: string;
  name: string;
  context: TicketContext;
  /** Signed in: the request goes to the API as a ticket. */
  signedIn: boolean;
}

/** Screenshots and short recordings, as the API accepts them. */
export const TICKET_FILES = {
  accept: "image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,video/quicktime",
  max: 3,
  imageBytes: 10 * 1024 * 1024,
  videoBytes: 25 * 1024 * 1024,
  totalBytes: 30 * 1024 * 1024,
} as const;

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;

/** Why these files can't go with a ticket, or null when they can. */
export function ticketFilesProblem(files: readonly File[]): string | null {
  if (files.length > TICKET_FILES.max) return `Attach at most ${TICKET_FILES.max} files.`;
  let total = 0;
  for (const f of files) {
    const image = IMAGE_TYPES.includes(f.type);
    if (!image && !VIDEO_TYPES.includes(f.type)) return `${f.name}: only screenshots (PNG, JPEG, GIF, WebP) and recordings (MP4, WebM, MOV).`;
    const cap = image ? TICKET_FILES.imageBytes : TICKET_FILES.videoBytes;
    if (f.size > cap) return `${f.name} is larger than ${mb(cap)}.`;
    total += f.size;
  }
  if (total > TICKET_FILES.totalBytes) return `The files are larger than ${mb(TICKET_FILES.totalBytes)} together.`;
  return null;
}

/** The message a request without a ticket carries: what was typed, files it could not take, where it came from. */
function contactDescription(input: TicketRequest, files: readonly File[]): string {
  return [
    input.description,
    ...(files.length ? ["", `${files.length} file(s) could not be attached: reply to this mail for them.`] : []),
  ].join("\n");
}

function apiMessage(e: unknown, fallback: string): string {
  if (isAxiosError(e)) {
    const data = e.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
    if (e.response?.status === 413) return "The files are too large.";
  }
  return e instanceof Error ? e.message : fallback;
}

/**
 * Sends a help request: a ticket on the API when signed in (with the files), else a mail to the support address
 * (POST /support/contact). Returns the ticket, or null when it was mailed (no ref). Throws with a message when it is
 * refused.
 */
export async function createSupportTicket(input: TicketRequest, files: readonly File[] = []): Promise<SupportTicket | null> {
  if (input.signedIn) {
    const form = new FormData();
    form.append("type", input.type);
    if (input.category) form.append("category", input.category);
    form.append("subject", input.subject);
    form.append("description", input.description);
    form.append("reply_to", input.replyTo);
    if (input.name) form.append("name", input.name);
    form.append("context", JSON.stringify(input.context));
    for (const f of files) form.append("attachments", f, f.name);
    try {
      const { data } = await instance.post("/api/v1/support/tickets", form, { headers: { "Content-Type": "multipart/form-data" } });
      if (!data?.success || !data?.result?.ticket) throw new Error(data?.message || "The ticket was not created");
      return data.result.ticket as SupportTicket;
    } catch (e) {
      // An API without tickets: mailed instead, below
      if (!(isAxiosError(e) && e.response?.status === 404)) throw new Error(apiMessage(e, "The ticket was not created"));
    }
  }
  await sendSupportContact(input, files);
  return null;
}

/** A help request without a ticket, mailed to the support address by the API (no sign-in needed). */
export async function sendSupportContact(input: TicketRequest, files: readonly File[] = []): Promise<void> {
  const body = {
    type: input.type,
    ...(input.category ? { category: input.category } : {}),
    subject: input.subject,
    description: contactDescription(input, files),
    reply_to: input.replyTo,
    ...(input.name ? { name: input.name } : {}),
    context: input.context,
  };
  try {
    const { data } = await instance.post("/api/v1/support/contact", body);
    if (!data?.success) throw new Error(data?.message || "Your message was not sent");
  } catch (e) {
    // An API from before /support/contact, or none reachable: say where to write instead
    if (isAxiosError(e) && (!e.response || e.response.status === 404)) {
      throw new Error(`Your message could not be sent. Email it to ${SUPPORT_EMAIL} instead.`);
    }
    throw new Error(apiMessage(e, "Your message was not sent"));
  }
}

/** My tickets, newest first; null when this API has no tickets (404). */
export async function fetchMyTickets(): Promise<SupportTicket[] | null> {
  try {
    const { data } = await instance.get("/api/v1/support/tickets", { cachePolicy: "no-store" });
    if (!data?.success) throw new Error(data?.message || "Could not load your tickets");
    return (data.result?.items ?? []) as SupportTicket[];
  } catch (e) {
    if (isAxiosError(e) && e.response?.status === 404) return null;
    throw new Error(apiMessage(e, "Could not load your tickets"));
  }
}

/** A satisfaction rating: of an answered ticket (its ref) or of a chat conversation ("chat-…"). */
export async function rateSupport(ref: string, score: number, comment?: string): Promise<void> {
  try {
    const { data } = await instance.post("/api/v1/support/ratings", { ref, score, ...(comment?.trim() ? { comment: comment.trim() } : {}) });
    if (!data?.success) throw new Error(data?.message || "The rating was not saved");
  } catch (e) {
    throw new Error(apiMessage(e, "The rating was not saved"));
  }
}

/** A ref for one chat conversation's rating. */
export function chatRatingRef(): string {
  const random = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}${Math.random()}`;
  return `chat-${random.replace(/[^A-Za-z0-9]/g, "").slice(0, 24)}`;
}
