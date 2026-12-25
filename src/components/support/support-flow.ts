import type { FlowConfig, FlowQuickReply, FlowStep } from "@enjoys/react-chatbot-plugin";
import type { SupportUser } from "./support-context";
import { supportFormSteps } from "./support-forms";
import { link, topicText, TOPICS, type TopicId } from "./support-knowledge";

// The support conversation (Markdown is on): a menu of topics, each answered from support-knowledge.ts with links
// into the app, and the forms of support-forms.tsx (contact, billing, feature request, and the multi-step bug report,
// DNS help, talk to a human and storage helper). Typed questions reach the same steps through keyword routes. Name and
// email are filled in for signed-in users.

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
  { label: "🐞 Report a bug", value: "bug", next: "bug" },
  { label: "🙋 Talk to a human", value: "human", next: "human" },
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
  { label: "💡 Suggest a feature", value: "feature", next: "feature" },
  { label: "◀ Main menu", value: "menu", next: "menu" },
];

/**
 * Ends the conversation: a reply with no next step ends the flow, and (signed in) the rating card asks how we did
 * (SupportChat's ratingPlugin, on flowEnd).
 */
export const DONE_REPLY: FlowQuickReply = { label: "👍 That's all, thanks", value: "done" };

const afterAnswer = (signedIn: boolean): FlowQuickReply[] => [
  { label: "◀ Main menu", value: "menu", next: "menu" },
  { label: "📝 Contact support", value: "contact", next: "contact" },
  ...(signedIn ? [DONE_REPLY] : []),
];

/** Follow-ups that fit a topic better than the general ones. */
const FOLLOW_UPS: Partial<Record<TopicId, FlowQuickReply[]>> = {
  "mail-apps": [topic("dns", "🌐 DNS records"), topic("shared", "👥 Aliases")],
  dns: [{ label: "🩺 Check my domain", value: "dns", next: "dns" }, topic("domains", "🏷️ Catch-all & subdomains")],
  domains: [topic("dns", "🌐 DNS records"), { label: "🩺 Check my domain", value: "dns", next: "dns" }],
  billing: [{ label: "💳 Ask a billing question", value: "billing-form", next: "billing-form" }],
  files: [{ label: "🧰 Storage setup helper", value: "storage", next: "storage" }, topic("shared-with-me", "🔗 Shared with me")],
  desktop: [{ label: "🙋 Talk to a human", value: "human", next: "human" }],
  calendar: [topic("security", "🔐 Security & 2FA")],
  security: [topic("clear-data", "🧹 Clear data on this device")],
};

const answerStep = (id: TopicId, signedIn: boolean): FlowStep => ({
  id: topicStep(id),
  message: topicText(id),
  quickReplies: [...(FOLLOW_UPS[id] ?? []), ...afterAnswer(signedIn)],
});

export const SUPPORT_GREETING = "👋 Hello! Pick a topic below, or type your question.";

/** When no keyword (support-knowledge.ts) matches. */
export function supportFallback(): string {
  return (
    `🤖 I'm not sure about that one. Try the ${link("guides", "/docs")} or the ${link("FAQ", "/faq")}, ` +
    "or choose **Talk to a human** and our team will reply by email."
  );
}

export function buildSupportFlow(user: SupportUser): FlowConfig {
  const hello = user.name ? `Hi ${user.name.split(" ")[0]}! 👋` : "Hi! 👋";
  return {
    startStep: "greeting",
    steps: [
      { id: "greeting", message: `${hello} I'm the **AirSend** assistant. What can I help you with?`, quickReplies: MENU },
      { id: "menu", message: "What else can I help you with?", quickReplies: MENU },
      { id: "more", message: "Here's everything I can answer:", quickReplies: MORE },
      ...(Object.keys(TOPICS) as TopicId[]).map((id) => answerStep(id, Boolean(user.email))),
      ...supportFormSteps(user),
    ],
  };
}
