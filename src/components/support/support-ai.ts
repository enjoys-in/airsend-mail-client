import {
  AiChatSseEvent,
  aiChatPlugin,
  type AiChatChunk,
  type ChatMessage,
  type ChatPlugin,
  type KeywordRoute,
  type SseEvent,
} from "@enjoys/react-chatbot-plugin";
import Cookies from "js-cookie";
import { __config } from "@/constants/config";
import { instance } from "@/lib/api/api.instance";
import { getMid } from "@/lib/api/auth-state";

// AI answers in the support chat: typed questions that no topic or form picks up go to the API's support assistant
// (POST /api/v1/ai/support, SSE like the composer's AI), which answers from AirSend's support knowledge only and
// offers "Talk to a human" when it doesn't know. Only when the server says it is on for this account (GET
// /api/v1/ai/status → support.enabled): off, signed out, or an older API, the chat works as before.

const PATH = "/api/v1/ai/support";

/** Whether the support assistant is on for the signed-in account. */
export async function supportAiAvailable(): Promise<boolean> {
  try {
    const { data } = await instance.get("/api/v1/ai/status", { cachePolicy: "no-store" });
    const support = data?.result?.support;
    // An older API has no support mode (no `support` in the status)
    return typeof support?.enabled === "boolean" ? support.enabled : false;
  } catch {
    return false;
  }
}

/** The API's events: {delta}, {done}, {error: {code, message}}. */
export function parseSupportEvent(event: SseEvent): AiChatChunk | null {
  let data: { delta?: unknown; done?: unknown; error?: { message?: unknown } } | null = null;
  try {
    data = JSON.parse(event.data);
  } catch {
    return null;
  }
  if (typeof data?.delta === "string") return { type: AiChatSseEvent.Delta, text: data.delta };
  if (data?.error) return { type: AiChatSseEvent.Error, message: String(data.error.message ?? "The assistant could not answer") };
  if (data?.done) return { type: AiChatSseEvent.Done };
  return null;
}

const GREETING = /^\s*(hi|hello|hey|hiya|howdy|yo|hola|good (morning|afternoon|evening)|thanks|thank you|thx|ok|okay)\b[\s!.,?]*$/i;

/** Whether typed text is something a keyword route (topic or form) already answers, as the plugin matches them. */
export function matchesKeyword(text: string, routes: readonly KeywordRoute[]): boolean {
  const t = text.trim();
  return routes.some((r) =>
    r.patterns.some((p) => {
      const value = r.caseSensitive ? t : t.toLowerCase();
      const pattern = r.caseSensitive ? p : p.toLowerCase();
      switch (r.matchType ?? "contains") {
        case "regex":
          try {
            return new RegExp(p, r.caseSensitive ? "" : "i").test(t);
          } catch {
            return false;
          }
        case "exact":
          return value === pattern;
        case "startsWith":
          return value.startsWith(pattern);
        default:
          return value.includes(pattern);
      }
    }),
  );
}

/** Whether the assistant should answer a message: typed questions only, not greetings, forms or keyword hits. */
export function aiShouldAnswer(message: Pick<ChatMessage, "sender" | "text" | "formData">, routes: readonly KeywordRoute[], liveAgent = false): boolean {
  const text = String(message.text ?? "").trim();
  if (message.sender !== "user" || !text || message.formData || liveAgent) return false;
  if (text.startsWith("/") || GREETING.test(text)) return false;
  return !matchesKeyword(text, routes);
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { "X-App-Version": "1.0.0", "X-App-Name": "AirSend" };
  const token = Cookies.get("access_token") || (typeof window !== "undefined" ? localStorage.getItem("access_token") : null);
  if (token) h.Authorization = `Bearer ${token}`;
  const mid = getMid();
  if (mid) h["X-Tenant-ID"] = mid;
  return h;
}

/** The plugin that sends unanswered questions to the support assistant. */
export function supportAiPlugin(routes: readonly KeywordRoute[]): ChatPlugin {
  return aiChatPlugin({
    endpoint: `${__config.APP.BASE_URL}${PATH}`,
    credentials: "include",
    headers,
    // The conversation only (the API holds the prompt and the knowledge); never the forms' collected data
    body: (req) => ({
      messages: req.messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: m.content })),
      site: typeof window === "undefined" ? undefined : window.location.origin,
    }),
    parseEvent: parseSupportEvent,
    maxHistory: 12,
    shouldRespond: (message, ctx) => aiShouldAnswer(message, routes, ctx.isLiveAgent()),
    errorMessage: "Sorry, I couldn't answer that just now. Try again, or choose **Talk to a human** and our team will reply by email.",
  });
}
