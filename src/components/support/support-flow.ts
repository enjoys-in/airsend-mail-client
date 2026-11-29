import type { FlowActionResult, FlowConfig, FlowQuickReply } from "@enjoys/react-chatbot-plugin";
import { SUPPORT_EMAIL, SUPPORT_REQUEST_TYPES, submitSupportRequest } from "@/lib/support";

// The support assistant: quick answers for common questions, and a "Contact support" form that goes to the support
// service (see lib/support.ts). The name and email are filled in for signed-in users.

const MENU: FlowQuickReply[] = [
  { label: "Getting started", value: "start", next: "start" },
  { label: "Email & domains", value: "mail", next: "mail" },
  { label: "Workspace & meetings", value: "workspace", next: "workspace" },
  { label: "Plans & billing", value: "plans", next: "plans" },
  { label: "Contact support", value: "contact", next: "contact" },
];

const AFTER_ANSWER: FlowQuickReply[] = [
  { label: "Back to menu", value: "menu", next: "menu" },
  { label: "Contact support", value: "contact", next: "contact" },
];

const answer = (id: string, message: string) => ({ id, message, quickReplies: AFTER_ANSWER });

export interface SupportUser {
  name?: string;
  email?: string;
}

export function buildSupportFlow(user: SupportUser): FlowConfig {
  const hello = user.name ? `Hi ${user.name.split(" ")[0]}!` : "Hi!";
  return {
    startStep: "greeting",
    steps: [
      { id: "greeting", message: `${hello} I'm the AirSend assistant. What can I help you with?`, quickReplies: MENU },
      { id: "menu", message: "What else can I help you with?", quickReplies: MENU },
      answer(
        "start",
        "Sign in, then open Mail, Workspace, Files or Calendar from the left sidebar. Your settings live under " +
          "your profile picture. Organization owners set up domains and storage once for everyone.",
      ),
      answer(
        "mail",
        "Add your domain in the admin panel, then publish the DNS records it shows (MX, SPF, DKIM and DMARC). " +
          "Delivery starts once they verify; DNS changes can take up to a few hours.",
      ),
      answer(
        "workspace",
        "Teams, channels and direct messages are under Workspace. Start or schedule a meeting from a channel or " +
          "the Meetings page; guests outside your organization wait in the lobby until you admit them.",
      ),
      answer(
        "plans",
        "You can compare plans on the Pricing page. To change your plan, or for invoices and custom plans, " +
          "contact support.",
      ),
      {
        id: "contact",
        message: "Tell us what's going on and we'll reply by email.",
        form: {
          id: "support",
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
              validation: { minLength: 10, message: "Please write at least 10 characters" },
            },
          ],
          submitLabel: "Send",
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
        message: `Thanks! Your request reached our support team. We'll reply by email (support: ${SUPPORT_EMAIL}).`,
        quickReplies: [{ label: "Back to menu", value: "menu", next: "menu" }],
      },
      {
        id: "failed",
        message: `Sorry, that didn't go through. Try again, or email us at ${SUPPORT_EMAIL}.`,
        quickReplies: [
          { label: "Try again", value: "retry", next: "send" },
          { label: "Back to menu", value: "menu", next: "menu" },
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
