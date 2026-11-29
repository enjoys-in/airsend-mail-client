import type { FlowActionResult, FlowConfig, FlowQuickReply } from "@enjoys/react-chatbot-plugin";
import { SUPPORT_EMAIL, SUPPORT_REQUEST_TYPES, submitSupportRequest } from "@/lib/support";
import { link } from "./support-knowledge";

// The support conversation (Markdown is on): quick answers with links, and a "Contact support" form that goes to the
// support API (lib/support.ts). Typed questions are answered by support-knowledge.ts. Name and email are filled in
// for signed-in users.

const MENU: FlowQuickReply[] = [
  { label: "🚀 Getting started", value: "start", next: "start" },
  { label: "✉️ Email & domains", value: "mail", next: "mail" },
  { label: "👥 Workspace & meetings", value: "workspace", next: "workspace" },
  { label: "💳 Plans & billing", value: "plans", next: "plans" },
  { label: "📚 Guides", value: "guides", next: "guides" },
  { label: "📝 Contact support", value: "contact", next: "contact" },
];

const AFTER_ANSWER: FlowQuickReply[] = [
  { label: "◀ Main menu", value: "menu", next: "menu" },
  { label: "📝 Contact support", value: "contact", next: "contact" },
];

const answer = (id: string, ...lines: string[]) => ({ id, message: lines.join("\n"), quickReplies: AFTER_ANSWER });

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
      answer(
        "start",
        "🚀 **Getting started**",
        "",
        `• ${link("Mail", "/v2/u/mail/inbox")}, ${link("Workspace", "/v2/workspace")}, ${link("Files", "/v2/files")} ` +
          `and ${link("Calendar", "/v2/calender")} are in the left sidebar`,
        `• Your profile and security: ${link("Settings", "/v2/u/settings")}`,
        `• Organization owners set up ${link("domains", "/h-panel/domains")} and storage once for everyone`,
        "",
        `Full guide: ${link("Getting started", "/docs/getting-started")}`,
      ),
      answer(
        "mail",
        "✉️ **Email & domains**",
        "",
        `Add your domain in ${link("Admin › Domains", "/h-panel/domains")}, then publish the DNS records it shows: ` +
          "**MX, SPF, DKIM and DMARC**. Delivery starts once they verify; DNS changes can take a few hours.",
        "",
        `Guides: ${link("DNS records", "/docs/dns-records")} · ${link("IMAP & SMTP", "/docs/imap-smtp")} · ` +
          link("Sending emails", "/docs/sending-emails"),
      ),
      answer(
        "workspace",
        "👥 **Workspace & meetings**",
        "",
        `• Teams, channels and direct messages: ${link("Workspace", "/v2/workspace")}`,
        `• Meetings: ${link("Meetings", "/v2/workspace/meetings")}, or start one from a channel`,
        "• Guests outside your organization wait in the lobby until you admit them",
        `• Team files: ${link("Workspace › Files", "/v2/workspace/files")}`,
      ),
      answer(
        "plans",
        "💳 **Plans & billing**",
        "",
        `Compare plans on the ${link("Pricing page", "/pricing")}. To change your plan, or for invoices and custom ` +
          "plans, contact support.",
      ),
      answer(
        "guides",
        "📚 **Guides**",
        "",
        `• ${link("Getting started", "/docs/getting-started")}`,
        `• ${link("Domains", "/docs/domain")} · ${link("DNS records", "/docs/dns-records")}`,
        `• ${link("IMAP & SMTP", "/docs/imap-smtp")} · ${link("Sending emails", "/docs/sending-emails")}`,
        `• ${link("Bulk sending", "/docs/bulk-sending")} · ${link("Calendar", "/docs/calendar")}`,
        `• ${link("Error messages", "/docs/error-messages")} · ${link("SMTP codes", "/docs/smtp-codes")}`,
        `• ${link("FAQ", "/faq")} · ${link("All guides", "/docs")}`,
      ),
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
