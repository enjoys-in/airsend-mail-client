import type { KeywordRoute } from "@enjoys/react-chatbot-plugin";
import { ANDROID_APP_URL, DESKTOP_RELEASE_URL, WINDOWS_APP_URL } from "@/constants/desktop";
import { SUPPORT_EMAIL } from "@/lib/support";

// What the support chat knows: one answer per topic, each linking to the page that helps. The flow (support-flow.ts)
// shows a topic as a step; typed questions reach the same step through keyword routes. Every fact here comes from
// the app itself (settings tabs, admin pages, docs, the mail server's DNS records): check the page when changing one.
//
// The chat renders Markdown links only for absolute https URLs (plain http on a local dev server), so links are
// built from the current site.

const site = (path: string) =>
  `${typeof window === "undefined" ? "https://airsend.in" : window.location.origin}${path}`;

/** A Markdown link to a page of this site (opens in a new tab). */
export const link = (label: string, path: string) => `[${label}](${site(path)})`;

/** A Markdown link to a tab of Settings (the URL hash picks the tab). */
const settings = (label: string, tab: string) => link(`Settings › ${label}`, `/v2/u/settings#${tab}`);

/** Most mail tabs of Settings are hidden from organization members who aren't admins (settingsMenu.tsx). */
const ORG_NOTE = "In an organization, your admin manages this for you.";

export const MAIL_MCP_URL = "https://api.airsend.in/mcp";
export const CALENDAR_MCP_URL = "https://calender.airsend.in/mcp";

export const CLOSING_NOTICE =
  "📦 **Airsend Mail is closing soon.** Running it needs heavy infrastructure, so development is complete and " +
  "the project will be archived: no new features or updates are planned. You can keep using it until it closes.";

export type TopicId =
  | "start"
  | "mail-apps"
  | "dns"
  | "domains"
  | "billing"
  | "shared"
  | "rules"
  | "blocked"
  | "scheduled"
  | "ai"
  | "files"
  | "shared-with-me"
  | "workspace"
  | "calendar"
  | "desktop"
  | "security"
  | "mcp"
  | "clear-data"
  | "guides";

export interface Topic {
  title: string;
  lines: string[];
}

export const TOPICS: Record<TopicId, Topic> = {
  start: {
    title: "🚀 Getting started",
    lines: [
      `• ${link("Mail", "/v2/u/mail/inbox")}, ${link("Workspace", "/v2/workspace")}, ${link("Files", "/v2/files")} ` +
        `and ${link("Calendar", "/v2/calender")} are in the left sidebar`,
      `• Your profile, password and security: ${link("Settings", "/v2/u/settings")}`,
      `• Organization owners set up ${link("domains", "/h-panel/domains")} and ${link("storage", "/v2/files/configure/storage")} once for everyone`,
      "",
      `Full guide: ${link("Getting started", "/docs/getting-started")}`,
    ],
  },
  "mail-apps": {
    title: "⚙️ Mail apps (IMAP & SMTP)",
    lines: [
      `1. Turn on **Enable IMAP access** in ${settings("IMAP/SMTP", "imap-smtp")}: it starts off. **Enable SMTP submission** is on unless you turned it off.`,
      "2. Server: `mail.enjoys.in` for both.",
      "3. IMAP: port **993** (SSL/TLS). SMTP: port **587** (STARTTLS); port 465 isn't offered. Don't use port 25. There's no POP3.",
      "4. Username: your **full email address** and your mailbox password (normal password authentication). App passwords are only for calendar apps.",
      "",
      `Step-by-step for Outlook, Thunderbird and Apple Mail: ${link("IMAP & SMTP guide", "/docs/imap-smtp")}.`,
      "To send from an alias in a mail app, also turn on **Allow sending from configured aliases** in the same tab.",
      ORG_NOTE,
    ],
  },
  dns: {
    title: "🌐 DNS records for your domain",
    lines: [
      `Open your domain in ${link("Admin › Domains", "/h-panel/domains")}: its **DNS records** table has the exact ` +
        "records (Type, Name, Content, Priority). Copy each into your DNS provider:",
      "• **MX** on `@`: `mail.enjoys.in`, priority 5",
      "• **SPF**, TXT on `@`: `v=spf1 include:spf.enjoys.in ~all`. Already have an SPF record? Add `include:spf.enjoys.in` to it before the `all`: a domain may have only one SPF record, and other senders' `include:`s are fine",
      "• **DKIM**, TXT on `default._domainkey`: the long `v=DKIM1; k=rsa; p=…` value, copied whole (split into quoted strings is fine)",
      "• **DMARC**, TXT on `_dmarc`: `v=DMARC1; p=quarantine; pct=100; rua=…; ruf=…`, or keep your own: one `v=DMARC1` record with `p=none`, `quarantine` or `reject` passes, whatever its report addresses (`p=none` gets a warning: it only monitors)",
      "",
      "Then press **Verify DNS records**: the status goes Not started → Pending → Verified. Under a record that doesn't pass, the table says why (for example two SPF records, or the include missing). DNS changes can take a few hours.",
      `Guides: ${link("DNS records", "/docs/dns-records")} · ${link("Domains", "/docs/domain")}`,
    ],
  },
  domains: {
    title: "🏷️ Domains & custom domain",
    lines: [
      `Organization admins add a domain in ${link("Admin › Domains › Add a domain", "/h-panel/domains/create")}, then publish its DNS records and verify it.`,
      "On the domain's page you can also turn on:",
      "• **Catch-all**: mail to unknown addresses goes to a mailbox you pick (it can also reply as the caught address). Off, such mail bounces back to the sender",
      "• **Wildcard subdomains**, and the domain's use in **Workspace**",
      "",
      `Guide: ${link("Domains", "/docs/domain")}`,
    ],
  },
  billing: {
    title: "💳 Plans & billing",
    lines: [
      `Compare plans on the ${link("Pricing page", "/pricing")}. The free plan has your main address plus 1 alias.`,
      "To change your plan, for invoices or a custom organization plan, ask us and our team replies by email.",
    ],
  },
  shared: {
    title: "👥 Shared mailboxes, send-as & aliases",
    lines: [
      `• **Share your mailbox or some folders**: ${settings("Shared Access", "shared-access")}, with teammates on your ` +
        "domain or invited guests, as **Read only**, **Read & Manage** (folders, flags, delete) or **Send As**",
      "• **Organization shared mailboxes** (no login of their own): admins create them and grant access in " +
        `${link("Admin › Shared Mailboxes", "/h-panel/org/shared-mailboxes")}. They appear under **Shared Mailboxes** in the mail sidebar`,
      `• **Aliases**: ${settings("Identity and addresses", "identity-and-addresses")} › Configured Addresses & Aliases. ` +
        "In an organization, your admin manages them",
      "• **Catch-all** is set per domain by your domain's admin",
    ],
  },
  rules: {
    title: "🧭 Rules, vacation & auto-reply",
    lines: [
      `• **Rules**: ${settings("Rules", "filters")}. The mail server runs them top to bottom (drag to reorder). Match all ` +
        "or any of From, To, Cc, Subject, Body, a header, attachments or size; then move, label, mark read, star, " +
        "trash, mark as spam (or never spam), forward a copy, redirect, auto-reply or stop. Test a rule, or apply it to mail you already have",
      `• **Vacation**: ${settings("Email Config", "email-config")} › Vacation: an out-of-office reply with first and last day, subject and message`,
      "• **Auto Reply** (same page): replies to new threads and to follow-ups",
      "",
      "Rules run on the server, so they also sort mail you read in other apps. There's no Sieve script editor: build rules with the rule builder.",
      ORG_NOTE,
    ],
  },
  blocked: {
    title: "🚫 Blocked & allowed senders",
    lines: [
      `${settings("Email Config", "email-config")} › Blocking:`,
      "• **Blocked Senders**: an address or a whole `@domain`. Their mail goes to **Spam** by default; you can choose **Reject with a bounce** instead",
      "• **Allowed Senders**: authenticated mail from them always reaches your Inbox (your rules still apply)",
      "• **Blocked Recipients**: addresses you can't send to",
      "",
      ORG_NOTE,
    ],
  },
  scheduled: {
    title: "⏰ Scheduled send & undo send",
    lines: [
      "• **Schedule**: in the composer's send menu choose **Schedule send…**: a preset (this afternoon, tomorrow morning, Monday morning…) or any time from 1 minute to 365 days ahead",
      `• **Change it**: ${link("Scheduled", "/v2/u/scheduled")}: Send now, Reschedule, or Cancel and edit (it goes back to Drafts with its attachments and images)`,
      "• **Undo send**: you have **5 seconds** after Send: press **Undo** in the message that appears",
    ],
  },
  ai: {
    title: "✨ AI writing tools",
    lines: [
      "In the composer, the AI menu can **Improve writing**, **Fix spelling & grammar**, **Make shorter** or **longer**, " +
        "change the tone (Formal, Friendly, Concise), **Translate** (16 languages), **Draft a reply from this thread** " +
        "(when replying) or do what you ask in **Ask AI…**.",
      "It works on the selected text, or on the whole draft. Then Accept, Replace, Insert below or Retry.",
      "It's off for guest accounts, in organizations that turn it off, and in shared mailboxes without Send As.",
    ],
  },
  files: {
    title: "📁 Files storage (Telegram, S3, Google Drive)",
    lines: [
      `Owners and admins connect storage once for the organization: ${link("Files › Add storage", "/v2/files/configure/storage/new")}. ` +
        "Everyone else: ask an owner or admin.",
      "• **Telegram**: create a bot with @BotFather, paste its token and press **Check**. For a **group**, make the bot an " +
        "admin with *Delete messages*; for a **channel**, with *Post messages* and *Delete messages of others*. Then **Find my chats**, or type the chat ID (`-100…`) or `@channelname`. " +
        "Files over 50 MB need your own Telegram app: open **Advanced** and paste the **API ID** and **API hash** from [my.telegram.org/apps](https://my.telegram.org/apps); " +
        "without them the storage shows **Bot API only (≤50 MB)** (uploads up to 50 MB, downloads up to 20 MB)",
      "• **S3-compatible** (Amazon S3, Cloudflare R2, MinIO, Spaces, Backblaze B2, Wasabi…): access key, secret, region, " +
        "bucket, and the endpoint (needed for all but Amazon S3). Tick **Use path-style URLs** for MinIO and some S3-compatible servers",
      "• **Google Drive**: bring your own Google Cloud OAuth client. Create a project, enable the **Google Drive API**, set the " +
        "OAuth consent screen to **External** with only the `drive.file` scope and **publish** it (in Testing, access expires after 7 days), " +
        "then create an OAuth client of type **Web application** with the redirect URI and JavaScript origin shown on the Google Drive setup page. " +
        "Paste its **Client ID** and **Client secret** and press **Connect Google Drive**. " +
        "*Google client invalid* in the storage list: replace the client secret in **Edit storage**, or reconnect",
    ],
  },
  "shared-with-me": {
    title: "🔗 Shared with me",
    lines: [
      `${link("Files › Shared with me", "/v2/files/shared")} lists files people in your organization shared with you, from ` +
        "Files and from Workspace chats and teams: who shared each, when, and its size. Double-click or right-click one to download it.",
      "To share yourself, right-click a file in Files: a public link (with an expiry) or people in your organization.",
    ],
  },
  workspace: {
    title: "💬 Workspace & Meet",
    lines: [
      `• Teams, channels and direct messages: ${link("Workspace", "/v2/workspace")}. Deleted your own message? **Undo** for 10 minutes`,
      `• Meetings: ${link("Meetings", "/v2/workspace/meetings")}, or start one from a channel. Before joining you pick ` +
        "your camera, microphone and background",
      "• No one can join a meeting unless they're invited or the host admits them",
      `• Team files: ${link("Workspace › Files", "/v2/workspace/files")}`,
    ],
  },
  calendar: {
    title: "📅 Calendar & CalDAV",
    lines: [
      `${link("Calendar", "/v2/calender")} has day, week and month views; invitations you get by mail can be answered from the inbox.`,
      `**Phone or desktop calendar apps (CalDAV)**: in ${settings("Calendar", "calendar")} turn on **Enable CalDAV Calendar**, ` +
        "then in **Calendar apps & app passwords** create an app password (shown once). Use the Server it shows, " +
        "your email as username, and the app password.",
      `Guide: ${link("Calendar", "/docs/calendar")}`,
      ORG_NOTE,
    ],
  },
  desktop: {
    title: "🖥️ Windows and Android apps",
    lines: [
      "The AirSend app signs in with your AirSend account (**Sign in with AirSend**), so there's no separate password to set up.",
      `**Windows 10 or 11 (64-bit)**: [download and run the installer](${WINDOWS_APP_URL}) (**airsend-mail-windows-x64-setup.exe**); a portable zip is also available on the release page. ` +
        "It isn't code-signed yet, so if Windows shows a warning, choose **More info**, then **Run anyway**.",
      `**Android 8 or later (64-bit phones)**: [download the APK](${ANDROID_APP_URL}) and open it. It isn't on Google Play yet, so Android asks you to allow your browser to install apps.`,
      `What's new: [release notes](${DESKTOP_RELEASE_URL}). There is no download for macOS, Linux or iPhone yet.`,
      `Prefer your own mail app? See ${link("IMAP & SMTP", "/docs/imap-smtp")}.`,
    ],
  },
  security: {
    title: "🔐 Security & 2FA",
    lines: [
      `${settings("Security", "security")}:`,
      "• **Authenticator app (2FA)**: Set Up Authenticator App, scan the QR code, enter the 6-digit code, then keep the backup codes (shown once)",
      "• **Passkeys**: sign in with Touch ID, Face ID, Windows Hello or a security key",
      "• In an organization, your admin may require 2FA or turn passkeys off",
      "",
      `Password and profile: ${settings("Account and password", "account-and-password")}. App passwords are for calendar apps, in ${settings("Calendar", "calendar")}.`,
    ],
  },
  mcp: {
    title: "🤖 AI connectors (MCP)",
    lines: [
      `Use AirSend from Claude, ChatGPT and other assistants: ${settings("AI connectors", "ai-connectors")}.`,
      `• Mail server: \`${MAIL_MCP_URL}\` · Calendar: \`${CALENDAR_MCP_URL}\``,
      "• **Claude or ChatGPT**: add a custom connector with that URL, sign in to AirSend and press **Allow**",
      "• **Claude Code, Cursor, scripts**: create an API key (it starts with `as_mcp_`, is shown once and can expire) and " +
        "send it as `Authorization: Bearer <key>`. Mail keys get only the permissions you tick (read is on by default)",
      "Revoke a key or a connected app there at any time. Not available for guest accounts.",
    ],
  },
  "clear-data": {
    title: "🧹 Clear data on this device",
    lines: [
      "**Log out** keeps this browser's local copy of your mail, settings and files lists (only for your account), so signing back in is quick.",
      "On a shared computer, open the account menu at the bottom of the sidebar and choose **Sign out and clear data on " +
        "this device**: it deletes the local mail and message bodies, caches, Workspace and Files data, and this chat's history.",
    ],
  },
  guides: {
    title: "📚 Guides",
    lines: [
      `• ${link("Getting started", "/docs/getting-started")} · ${link("Account", "/docs/account")}`,
      `• ${link("Domains", "/docs/domain")} · ${link("DNS records", "/docs/dns-records")}`,
      `• ${link("IMAP & SMTP", "/docs/imap-smtp")} · ${link("Sending emails", "/docs/sending-emails")}`,
      `• ${link("Bulk sending", "/docs/bulk-sending")} · ${link("Calendar", "/docs/calendar")}`,
      `• ${link("Error messages", "/docs/error-messages")} · ${link("SMTP codes", "/docs/smtp-codes")}`,
      `• ${link("FAQ", "/faq")} · ${link("All guides", "/docs")}`,
    ],
  },
};

/** A topic as one Markdown message. */
export const topicText = (id: TopicId) => [`**${TOPICS[id].title}**`, "", ...TOPICS[id].lines].join("\n");

/** Whole words only (the plugin's default match is "contains", so "plan" would fire on "explanation"). */
const words = (...w: string[]) => [`\\b(${w.join("|")})\\b`];

/** Typed text that jumps to a flow step: a topic's answer (with its follow-up buttons) or a form. */
export const toStep = (patterns: string[], next: string, priority = 0): KeywordRoute => ({
  patterns,
  matchType: "regex",
  next,
  priority,
});

const reply = (patterns: string[], response: string, priority = 0): KeywordRoute => ({
  patterns,
  matchType: "regex",
  response,
  priority,
});

export function supportKeywords(): KeywordRoute[] {
  return [
    reply(words("closing", "closed", "shut ?down", "archived?", "discontinued?"), CLOSING_NOTICE, 10),
    // Intents that start a form (support-forms.tsx), ahead of the topic answers.
    toStep(words("bugs?", "broken", "crash(es|ed)?", "not working", "doesn'?t work", "report (a|an) (bug|issue|problem)"), "bug", 6),
    toStep(words("human", "agent", "person", "someone", "talk to", "speak to", "contact", "email you"), "human", 5),
    toStep(words("feature request", "suggest(ion)?", "would be nice", "idea"), "feature", 5),
    toStep(words("set ?up storage", "connect storage", "add storage", "storage helper"), "storage", 5),
    toStep(words("mcp", "connectors?", "claude", "chatgpt", "cursor", "as_mcp", "api keys?"), "mcp", 4),
    toStep(words("clear data", "shared computer", "public computer", "wipe", "local data"), "clear-data", 4),
    toStep(words("shared with me"), "shared-with-me", 4),
    toStep(words("dns", "mx", "spf", "dkim", "dmarc", "verify", "verification", "verified"), "dns-answer", 3),
    toStep(words("catch.?all", "wildcard", "custom domain", "domains?"), "domains", 2),
    toStep(words("smtp", "imap", "pop3?", "outlook", "thunderbird", "apple mail", "mail (app|client)", "ports?"), "mail-apps", 2),
    toStep(words("shared mailbox(es)?", "send.as", "delegat(e|ion)", "aliases", "alias", "shared access"), "shared", 2),
    toStep(words("rules?", "filters?", "sieve", "vacation", "out of office", "auto.?reply", "autoresponder"), "rules", 2),
    toStep(words("schedul(e|ed|ing)", "send later", "undo send", "undo", "unsend", "recall"), "scheduled", 2),
    toStep(
      words(
        "telegram", "s3", "r2", "minio", "wasabi", "backblaze", "google drive", "storage", "bucket", "path.style",
        "oauth client", "client secret", "api.?id", "api.?hash", "mtproto", "bot api only",
      ),
      "files",
      2,
    ),
    toStep(words("block(ed)?", "allowed senders?", "unblock", "spam", "junk"), "blocked", 1),
    toStep(words("ai", "rewrite", "grammar", "translate", "tone", "ask ai"), "ai", 1),
    toStep(words("2fa", "two.factor", "totp", "authenticator", "passkeys?", "backup codes?", "security", "password"), "security", 1),
    toStep(words("caldav", "calendar", "events?", "invites?", "rsvp"), "calendar", 1),
    toStep(words("desktop", "windows app", "mac app", "linux app", "download the app", "android app", "phone app", "mobile app", "apk"), "desktop", 1),
    toStep(words("pricing", "price", "plans?", "billing", "invoices?", "upgrade", "subscription", "payment"), "billing", 1),
    toStep(words("meetings?", "meet", "calls?", "video", "lobby", "workspace", "channels?", "direct messages?", "dms?"), "workspace"),
    toStep(words("files?", "uploads?", "downloads?", "share", "sharing"), "files"),
    reply(
      words("bounced?", "bounces", "deliver(y|ed)?", "not received", "rejected", "error code"),
      `📬 Check ${link("Sending emails", "/docs/sending-emails")}, ${link("Error messages", "/docs/error-messages")} ` +
        `and ${link("SMTP codes", "/docs/smtp-codes")}. Delivery logs are in ${link("Admin › Email events", "/h-panel/emails-events")}.`,
    ),
    reply(
      words("bulk", "campaigns?", "newsletters?", "marketing", "mass mail"),
      `📣 For high-volume sending limits and best practices, see the ${link("Bulk sending guide", "/docs/bulk-sending")}. Email campaigns aren't available in Airsend yet.`,
    ),
    reply(words("tasks?", "projects?", "kanban", "board", "todo"), `✅ Projects and tasks are in ${link("Tasks", "/v2/tasks")}.`),
    reply(
      words("privacy", "gdpr", "terms", "personal data", "delete my account"),
      `🛡️ ${link("Privacy policy", "/privacy-policy")} · ${link("Terms", "/terms")} · ` +
        `${link("How we handle mail", "/how-we-handle-mails")}. To have your data removed, choose **Talk to a human**.`,
    ),
    reply(
      words("features?", "changelog", "what'?s new", "updates?", "version"),
      `✨ ${link("Features", "/features")} · ${link("Changelog", "/change-logs")} · ${link("FAQ", "/faq")}`,
    ),
    toStep(words("docs?", "documentation", "guides?", "help", "faq", "how to"), "guides", -1),
    reply(words("support email", "email address"), `📝 Write to **${SUPPORT_EMAIL}**, or choose **Talk to a human**.`, -2),
  ];
}
