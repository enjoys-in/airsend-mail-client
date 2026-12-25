import type { FlowActionResult, FlowConfig, FlowQuickReply, FlowStep } from "@enjoys/react-chatbot-plugin";
import { SUPPORT_EMAIL, SUPPORT_REQUEST_TYPES, submitSupportRequest } from "@/lib/support";
import { link, topicText, TOPICS, type TopicId } from "./support-knowledge";

// The support conversation (Markdown is on): a menu of topics, each answered from support-knowledge.ts with links
// into the app, and a "Contact support" form that goes to the support service (lib/support.ts). Typed questions
// reach the same topic steps through keyword routes. Name and email are filled in for signed-in users.

/** Step id of each topic's answer ("dns" is taken by the DNS helper). */
export const topicStep = (id: TopicId) => (id === "dns" ? "dns-answer" : id);

const topic = (id: TopicId, label?: string): FlowQuickReply => ({
  label: label ?? TOPICS[id].title,
  value: id,
  next: topicStep(id),
});

const MENU: FlowQuickReply[] = [
  topic("mail-apps", "⚙️ Mail apps"),
  topic("dns", "🌐 DNS & domains"),
  topic("shared", "👥 Shared & aliases"),
  topic("rules", "🧭 Rules & vacation"),
  topic("files", "📁 Files storage"),
  topic("security", "🔐 Security & 2FA"),
  { label: "➕ More topics", value: "more", next: "more" },
  { label: "📝 Contact support", value: "contact", next: "contact" },
];

const MORE: FlowQuickReply[] = [
  topic("start", "🚀 Getting started"),
  topic("domains", "🏷️ Custom domains"),
  topic("blocked", "🚫 Blocked senders"),
  topic("scheduled", "⏰ Schedule & undo send"),
  topic("ai", "✨ AI writing"),
  topic("shared-with-me", "🔗 Shared with me"),
  topic("workspace", "💬 Workspace & Meet"),
  topic("calendar", "📅 Calendar & CalDAV"),
  topic("desktop", "🖥️ Desktop app"),
  topic("mcp", "🤖 AI connectors (MCP)"),
  topic("billing", "💳 Plans & billing"),
  topic("clear-data", "🧹 Clear data on this device"),
  topic("guides", "📚 Guides"),
  { label: "◀ Main menu", value: "menu", next: "menu" },
];

const AFTER_ANSWER: FlowQuickReply[] = [
  { label: "◀ Main menu", value: "menu", next: "menu" },
  { label: "📝 Contact support", value: "contact", next: "contact" },
];

/** Follow-ups that fit a topic better than the general ones. */
const FOLLOW_UPS: Partial<Record<TopicId, FlowQuickReply[]>> = {
  "mail-apps": [topic("dns", "🌐 DNS records"), topic("shared", "👥 Aliases")],
  dns: [topic("domains", "🏷️ Catch-all & subdomains")],
  domains: [topic("dns", "🌐 DNS records")],
  files: [topic("shared-with-me", "🔗 Shared with me")],
  calendar: [topic("security", "🔐 Security & 2FA")],
  security: [topic("clear-data", "🧹 Clear data on this device")],
};

const answerStep = (id: TopicId): FlowStep => ({
  id: topicStep(id),
  message: topicText(id),
  quickReplies: [...(FOLLOW_UPS[id] ?? []), ...AFTER_ANSWER],
});

export const SUPPORT_GREETING = "👋 Hello! Pick a topic below, or type your question.";

/** When no keyword (support-knowledge.ts) matches. */
export function supportFallback(): string {
  return (
    `🤖 I'm not sure about that one. Try the ${link("guides", "/docs")} or the ${link("FAQ", "/faq")}, ` +
    "or choose **Contact support** and our team will reply by email."
  );
}

export interface SupportUser {
  name?: string;
  email?: string;
}

export function buildSupportFlow(user: SupportUser): FlowConfig {
  const hello = user.name ? `Hi ${user.name.split(" ")[0]}! 👋` : "Hi! 👋";
  return {
    startStep: "greeting",
    steps: [
      { id: "greeting", message: `${hello} I'm the **AirSend** assistant. What can I help you with?`, quickReplies: MENU },
      { id: "menu", message: "What else can I help you with?", quickReplies: MENU },
      { id: "more", message: "Here's everything I can answer:", quickReplies: MORE },
      ...(Object.keys(TOPICS) as TopicId[]).map(answerStep),
      {
        id: "contact",
        message: "📝 Tell us what's going on and we'll reply by email.",
        form: {
          id: "support",
          title: "Contact support",
          fields: [
            {
              name: "type",
              type: "select",
              label: "Topic",
              required: true,
              options: SUPPORT_REQUEST_TYPES,
              defaultValue: "bugs-issue",
            },
            { name: "name", type: "text", label: "Name", required: true, defaultValue: user.name ?? "" },
            { name: "email", type: "email", label: "Email", required: true, defaultValue: user.email ?? "" },
            {
              name: "description",
              type: "textarea",
              label: "How can we help?",
              required: true,
              placeholder: "Describe the problem or your question…",
              validation: { minLength: 10, message: "Please write at least 10 characters" },
            },
          ],
          submitLabel: "🚀 Send",
        },
        next: "send",
      },
      {
        id: "send",
        asyncAction: {
          handler: "submit-support",
          loadingMessage: "Sending your request…",
          onSuccess: "sent",
          onError: "failed",
        },
      },
      {
        id: "sent",
        message: `✅ **Sent!** Your request reached our support team, and we'll reply by email.\n\nSupport: **${SUPPORT_EMAIL}**`,
        quickReplies: [{ label: "◀ Main menu", value: "menu", next: "menu" }],
      },
      {
        id: "failed",
        message: `❌ Sorry, that didn't go through. Try again, or email us at **${SUPPORT_EMAIL}**.`,
        quickReplies: [
          { label: "🔄 Try again", value: "retry", next: "send" },
          { label: "◀ Main menu", value: "menu", next: "menu" },
        ],
      },
    ],
  };
}

/** Sends the collected form to support; the page it was sent from is added to the message. */
export async function submitFromChat(data: Record<string, unknown>): Promise<FlowActionResult> {
  const text = (key: string) => String(data[key] ?? "").trim();
  try {
    await submitSupportRequest({
      type: text("type") || "other",
      name: text("name"),
      email: text("email"),
      description: `${text("description")}\n\n— Sent from the support chat on ${window.location.pathname}`,
    });
    return { status: "success" };
  } catch (err) {
    return { status: "error", message: err instanceof Error ? err.message : undefined };
  }
}
