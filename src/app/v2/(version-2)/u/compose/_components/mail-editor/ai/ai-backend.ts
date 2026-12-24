/**
 * Writing help for the composer, from the API's AI endpoint (POST /api/v1/ai/compose, streamed as
 * server-sent events; GET /api/v1/ai/status says whether it is on for the active mailbox).
 * The server holds the provider key, enforces guest / organisation policy and rate limits, and
 * neither logs nor stores the text.
 */
import Cookies from "js-cookie";
import { __config } from "@/constants/config";
import { instance } from "@/lib/api/api.instance";
import { getMid } from "@/lib/api/auth-state";
import { getActiveMailbox, shouldAttachMailboxHeader } from "@/lib/api/mailbox-context";
import { capThread, createSseParser } from "@/lib/mail/editor/sse";

export type AiTone = "formal" | "friendly" | "concise";
export type AiAction =
  | { kind: "improve" }
  | { kind: "fix" }
  | { kind: "shorten" }
  | { kind: "expand" }
  | { kind: "tone"; tone: AiTone }
  | { kind: "translate"; language: string }
  | { kind: "reply"; thread: string }
  | { kind: "prompt"; prompt: string; thread?: string };

export interface AiRequest {
  action: AiAction;
  /** The text to work on (selection or whole draft); may be empty for reply/prompt. */
  text: string;
  scope: "selection" | "draft";
  subject?: string;
}

export type AiDisabledReason = "AI_DISABLED" | "GUEST" | "ORG_POLICY" | "MAILBOX_FORBIDDEN";

export interface AiStatus {
  enabled: boolean;
  reason?: AiDisabledReason;
  limits: { text_max: number; thread_max: number; prompt_max: number };
}

export const AI_LANGUAGES: { code: string; name: string }[] = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "pt-BR", name: "Portuguese (Brazil)" },
  { code: "nl", name: "Dutch" },
  { code: "hi", name: "Hindi" },
  { code: "bn", name: "Bengali" },
  { code: "ar", name: "Arabic" },
  { code: "tr", name: "Turkish" },
  { code: "ru", name: "Russian" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "zh", name: "Chinese" },
];

const DEFAULT_LIMITS = { text_max: 20000, thread_max: 12000, prompt_max: 1000 };

/** A refusal or failure from the AI endpoint, with a message fit to show. */
export class AiServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly retryAfter?: number
  ) {
    super(message);
  }
  /** The feature is off for this mailbox: the AI tools should disappear. */
  get disablesAi() {
    return this.code === "AI_DISABLED" || this.code === "GUEST" || this.code === "ORG_POLICY" || this.code === "MAILBOX_FORBIDDEN";
  }
}

export function disabledMessage(reason?: string): string {
  switch (reason) {
    case "GUEST":
      return "AI writing is not available for guest accounts.";
    case "ORG_POLICY":
      return "Your organisation has turned AI writing off.";
    case "MAILBOX_FORBIDDEN":
      return "AI writing is not available for this shared mailbox (it needs send-as permission).";
    default:
      return "AI writing is not available on this server.";
  }
}

function messageFor(status: number, code: string, message: string | undefined, retryAfter?: number): string {
  switch (code) {
    case "RATE_LIMITED":
      return `You've used AI writing a lot just now. Try again${retryAfter ? ` in ${retryAfter < 90 ? `${retryAfter} seconds` : `${Math.ceil(retryAfter / 60)} minutes`}` : " later"}.`;
    case "TOO_LONG":
      return "That is too much text for the AI. Select a shorter part.";
    case "AI_OVERLOADED":
      return "The AI service is busy. Try again in a moment.";
    case "AI_TIMEOUT":
      return "The AI took too long to answer. Try again.";
    case "AI_REFUSED":
      return "The AI declined this request.";
    case "AI_DISABLED":
    case "GUEST":
    case "ORG_POLICY":
    case "MAILBOX_FORBIDDEN":
      return disabledMessage(code);
    case "VALIDATION":
      return message || "The request was not accepted.";
    default:
      return message || (status >= 500 ? "The AI service failed. Try again." : "The AI request failed.");
  }
}

/** The headers the API instance adds to every request (auth, tenant, active mailbox). */
function apiHeaders(url: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
    "X-App-Version": "1.0.0",
    "X-App-Name": "AirSend",
  };
  const token = Cookies.get("access_token") || (typeof window !== "undefined" ? localStorage.getItem("access_token") : null);
  if (token) headers.Authorization = `Bearer ${token}`;
  const mid = getMid();
  if (mid) headers["X-Tenant-ID"] = mid;
  const mailbox = getActiveMailbox();
  if (mailbox && shouldAttachMailboxHeader(url)) headers["X-Mailbox-Email"] = mailbox;
  return headers;
}

const statusCache = new Map<string, Promise<AiStatus>>();

/** Whether AI writing is on for the active mailbox. Cached per mailbox for the session. */
export function getAiStatus(force = false): Promise<AiStatus> {
  const key = getActiveMailbox() ?? "";
  if (!force && statusCache.has(key)) return statusCache.get(key)!;
  const request = instance
    .get("/api/v1/ai/status")
    .then(({ data }) => {
      const r = data?.result ?? {};
      return { enabled: !!r.enabled, reason: r.reason, limits: { ...DEFAULT_LIMITS, ...(r.limits ?? {}) } } as AiStatus;
    })
    .catch((e) => {
      const status = e?.response?.status as number | undefined;
      const code = e?.response?.data?.code as string | undefined;
      // An API without the endpoint (404), or one with AI off, means no AI tools.
      if (status === 404 || status === 503 || status === 403) {
        return { enabled: false, reason: (code as AiDisabledReason) ?? "AI_DISABLED", limits: DEFAULT_LIMITS };
      }
      statusCache.delete(key);
      // Network trouble: let the tools show and report the error when used.
      return { enabled: true, limits: DEFAULT_LIMITS };
    });
  statusCache.set(key, request);
  return request;
}

/** Forget the cached status (e.g. after the server said AI is off). */
export function markAiDisabled(reason: AiDisabledReason) {
  statusCache.set(getActiveMailbox() ?? "", Promise.resolve({ enabled: false, reason, limits: DEFAULT_LIMITS }));
}

function body(req: AiRequest, limits: AiStatus["limits"]) {
  const { action, text, scope, subject } = req;
  const out: Record<string, unknown> = { action: action.kind, text, scope };
  if (subject) out.subject = subject.slice(0, 500);
  if (action.kind === "tone") out.tone = action.tone;
  if (action.kind === "translate") out.language = action.language;
  if (action.kind === "prompt") out.prompt = action.prompt.slice(0, limits.prompt_max);
  const thread = action.kind === "reply" ? action.thread : action.kind === "prompt" ? action.thread : undefined;
  if (thread) out.thread = capThread(thread, limits.thread_max);
  return out;
}

/** Runs an AI action and returns the new text. `onText` receives the text so far while it streams. */
export async function runAi(
  req: AiRequest,
  { signal, onText, limits = DEFAULT_LIMITS }: { signal: AbortSignal; onText?: (text: string) => void; limits?: AiStatus["limits"] }
): Promise<{ text: string; truncated: boolean }> {
  if (req.text.length > limits.text_max) {
    throw new AiServiceError("That is too much text for the AI. Select a shorter part.", 413, "TOO_LONG");
  }
  const path = "/api/v1/ai/compose";
  const res = await fetch(`${__config.APP.BASE_URL}${path}`, {
    method: "POST",
    credentials: "include",
    headers: apiHeaders(path),
    body: JSON.stringify(body(req, limits)),
    signal,
  });

  if (!res.ok) {
    let data: { code?: string; message?: string; retry_after?: number } = {};
    try {
      data = await res.json();
    } catch {
      /* not JSON */
    }
    const retryAfter = data.retry_after ?? (Number(res.headers.get("Retry-After")) || undefined);
    const code = data.code ?? (res.status === 429 ? "RATE_LIMITED" : res.status === 503 ? "AI_DISABLED" : "AI_ERROR");
    const err = new AiServiceError(messageFor(res.status, code, data.message, retryAfter), res.status, code, retryAfter);
    if (err.disablesAi) markAiDisabled(code as AiDisabledReason);
    throw err;
  }

  const type = res.headers.get("Content-Type") ?? "";
  if (!type.includes("text/event-stream") || !res.body) {
    const data = await res.json();
    const text = String(data?.result?.text ?? "");
    onText?.(text);
    return { text: text.trim(), truncated: !!data?.result?.truncated };
  }

  let text = "";
  let truncated = false;
  let failure = null as AiServiceError | null;
  const parser = createSseParser((event) => {
    if ("delta" in event && typeof event.delta === "string") {
      text += event.delta;
      onText?.(text);
    } else if ("done" in event) {
      truncated = !!event.truncated;
    } else if ("error" in event) {
      failure = new AiServiceError(messageFor(502, event.error.code, event.error.message), 502, event.error.code);
    }
  });
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    parser.push(value);
  }
  parser.end();
  if (failure) throw failure;
  return { text: text.trim(), truncated };
}
