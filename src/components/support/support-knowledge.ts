import type { KeywordRoute } from "@enjoys/react-chatbot-plugin";
import { SUPPORT_EMAIL } from "@/lib/support";

// What the support chat answers when someone types instead of tapping a button. Every answer links to the page that
// helps. The chat's Markdown only renders absolute http(s) links, so links are built from the current site.

const site = (path: string) =>
  `${typeof window === "undefined" ? "https://airsend.in" : window.location.origin}${path}`;

/** A Markdown link to a page of this site (opens in a new tab). */
export const link = (label: string, path: string) => `[${label}](${site(path)})`;

/** Whole words only (the plugin's default match is "contains", so "plan" would fire on "explanation"). */
const words = (...w: string[]) => [`\\b(${w.join("|")})\\b`];

const route = (patterns: string[], response: string, priority = 0): KeywordRoute => ({
  patterns,
  matchType: "regex",
  response,
  priority,
});

export const CLOSING_NOTICE =
  "📦 **Airsend Mail is closing soon.** Running it needs heavy infrastructure, so development is complete and " +
  "the project will be archived: no new features or updates are planned. You can keep using it until it closes.";

export function supportKeywords(): KeywordRoute[] {
  return [
    route(words("closing", "close", "closed", "shut ?down", "archived?", "discontinued?"), CLOSING_NOTICE, 10),
    route(
      words("pricing", "price", "prices", "plans?", "billing", "invoices?", "upgrade", "subscription", "payment"),
      `💳 Compare plans on the ${link("Pricing page", "/pricing")}. To change your plan, or for invoices and ` +
        "custom plans, choose **Contact support**.",
    ),
    route(
      words("dns", "mx", "spf", "dkim", "dmarc", "domains?", "verify", "verification"),
      `🌐 Add your domain in ${link("Admin › Domains", "/h-panel/domains")}, then publish the records it shows ` +
        `(**MX, SPF, DKIM, DMARC**). Guides: ${link("DNS records", "/docs/dns-records")} · ` +
        `${link("Domains", "/docs/domain")}. DNS changes can take a few hours to verify.`,
    ),
    route(
      words("smtp", "imap", "pop3?", "outlook", "thunderbird", "apple mail", "mail client", "app password", "ports?"),
      `⚙️ Server names, ports and settings for mail apps: ${link("IMAP & SMTP guide", "/docs/imap-smtp")}.`,
    ),
    route(
      words("bounced?", "bounces", "spam", "junk", "deliver(y|ed)?", "not received", "blocked", "rejected", "error code"),
      `📬 Check ${link("Sending emails", "/docs/sending-emails")}, ${link("Error messages", "/docs/error-messages")} ` +
        `and ${link("SMTP codes", "/docs/smtp-codes")}. Delivery logs are in ` +
        `${link("Admin › Email events", "/h-panel/emails-events")}.`,
    ),
    route(
      words("bulk", "campaigns?", "newsletters?", "marketing", "mass mail"),
      `📣 Bulk sending: ${link("Bulk sending guide", "/docs/bulk-sending")} · ` +
        `${link("Admin › Campaigns", "/h-panel/campaigns")}.`,
    ),
    route(
      words("calendar", "events?", "invites?", "invitation", "rsvp", "schedule"),
      `📅 Open ${link("Calendar", "/v2/calender")}. How invitations work: ${link("Calendar guide", "/docs/calendar")}.`,
    ),
    route(
      words("meetings?", "calls?", "video", "lobby", "waiting room", "guests?"),
      `🎥 Start or schedule one from ${link("Meetings", "/v2/workspace/meetings")} or from a channel. Guests ` +
        "outside your organization wait in the lobby until you admit them.",
    ),
    route(
      words("workspace", "teams?", "channels?", "chat", "direct messages?", "dms?", "threads?"),
      `👥 Teams, channels and direct messages are in ${link("Workspace", "/v2/workspace")}. Your own messages ` +
        "can be undone for 10 minutes after you delete them.",
    ),
    route(
      words("files?", "storage", "uploads?", "download", "share", "sharing", "s3", "telegram", "pin"),
      `📁 ${link("Files", "/v2/files")} holds your organization's storage; team files are in ` +
        `${link("Workspace › Files", "/v2/workspace/files")}. Right-click a file to pin, share (a link or people) ` +
        "or download it.",
    ),
    route(
      words("tasks?", "projects?", "kanban", "board", "todo"),
      `✅ Projects and tasks are in ${link("Tasks", "/v2/tasks")}.`,
    ),
    route(
      words("password", "log ?in", "sign ?in", "2fa", "two.factor", "profile", "account", "settings"),
      `🔐 Your profile and security are in ${link("Settings", "/v2/u/settings")}. More: ` +
        `${link("Account guide", "/docs/account")}.`,
    ),
    route(
      words("api", "webhooks?", "developers?", "cors", "integration"),
      `🧩 For developers: ${link("API keys", "/h-panel/api")} · ${link("Webhooks", "/h-panel/webhook")} · ` +
        `${link("CORS origins", "/h-panel/cors-origins")}.`,
    ),
    route(
      words("privacy", "gdpr", "terms", "personal data", "delete my account"),
      `🛡️ ${link("Privacy policy", "/privacy-policy")} · ${link("Terms", "/terms")}. To have your data removed, ` +
        "choose **Contact support**.",
    ),
    route(
      words("features?", "what can", "changelog", "what'?s new", "updates?"),
      `✨ ${link("Features", "/features")} · ${link("Changelog", "/change-logs")} · ${link("FAQ", "/faq")}`,
    ),
    route(
      words("docs?", "documentation", "guides?", "help", "faq", "how to"),
      `📚 ${link("Getting started", "/docs/getting-started")} · ${link("All guides", "/docs")} · ` +
        `${link("FAQ", "/faq")}`,
      -1,
    ),
    route(
      words("human", "agent", "person", "someone", "contact", "support", "email you"),
      `📝 Choose **Contact support** in the menu and we'll reply by email, or write to **${SUPPORT_EMAIL}**.`,
      -2,
    ),
  ];
}
