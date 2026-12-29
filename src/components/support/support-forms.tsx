"use client";

import {
  filesFromValue,
  type FlowActionResult,
  type FlowQuickReply,
  type FlowStep,
  type FormFieldConfig,
  type FormFieldOption,
  type StepComponentProps,
} from "@enjoys/react-chatbot-plugin";
import { useState, type ComponentType } from "react";
import { SUPPORT_EMAIL, TICKET_FILES, createSupportTicket, ticketFilesProblem, type TicketContext } from "@/lib/support";
import { contextLines, supportContext, type SupportUser } from "./support-context";
import { link } from "./support-knowledge";

// The support chat's forms. Single-step: contact support, billing question, feature request. Multi-step (the plugin
// has no multi-step form of its own, so each step is a flow step with its own form; the answers add up in the chat's
// collected data): report a bug, domain & DNS help, talk to a human, and the storage setup helper.
//
// Signed in, every form becomes a ticket on the API (lib/support.ts): the answers as its description, the context
// from support-context.ts, and in "Report a bug" up to 3 screenshots or short recordings. The chat then shows the
// ticket's ref ("Ticket AS-1234 created"), and My tickets its status. Signed out, or on an API without tickets, the
// request goes to the old support service (type, name, email and a description; files can't go there, so a signed-out
// bug report asks for a link instead). Field names are unique per form: every form's answers land in the same
// collected data.

export type SupportFormKind = "contact" | "billing" | "feature" | "bug" | "dns" | "human";

const MENU_REPLY: FlowQuickReply = { label: "◀ Main menu", value: "menu", next: "menu" };

const options = (...pairs: [value: string, label: string][]): FormFieldOption[] =>
  pairs.map(([value, label]) => ({ value, label }));

const AREAS = options(
  ["mail", "Mail"],
  ["calendar", "Calendar"],
  ["files", "Files"],
  ["workspace", "Workspace"],
  ["meet", "Meet"],
  ["tasks", "Tasks"],
  ["desktop", "Desktop app"],
  ["admin", "Admin panel"],
);

const CATEGORIES = options(
  ["account", "Account & sign-in"],
  ["mail", "Mail"],
  ["domains", "Domains & DNS"],
  ["calendar", "Calendar"],
  ["files", "Files & storage"],
  ["workspace", "Workspace & Meet"],
  ["billing", "Plans & billing"],
  ["privacy", "Privacy & my data"],
  ["other", "Something else"],
);

const SEVERITIES = options(
  ["blocking", "🔴 It stops me from working"],
  ["major", "🟠 Something's wrong, but I can work around it"],
  ["minor", "🟢 Minor or cosmetic"],
);

const BILLING_TOPICS = options(
  ["change-plan", "Change my plan"],
  ["invoice", "Invoices & receipts"],
  ["custom", "Custom or organization plan"],
  ["payment", "A payment problem"],
  ["other", "Something else"],
);

const DNS_ISSUES = options(
  ["mx", "Mail doesn't arrive (MX)"],
  ["spf", "SPF fails, or mail lands in spam"],
  ["dkim", "DKIM isn't verified"],
  ["dmarc", "DMARC"],
  ["verify", "The domain won't verify"],
);

const URGENCY = options(
  ["today", "Today: it's blocking me"],
  ["week", "This week"],
  ["any", "Whenever you can"],
);

const emailField = (name: string, user: SupportUser): FormFieldConfig => ({
  name,
  type: "email",
  label: "Reply to",
  required: true,
  defaultValue: user.email ?? "",
  validation: { pattern: "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", message: "Enter a valid email address" },
});

/** Signed in, the account's name goes along unseen; otherwise we ask for it. */
const nameField = (field: string, user: SupportUser): FormFieldConfig =>
  user.name
    ? { name: field, type: "hidden", defaultValue: user.name }
    : { name: field, type: "text", label: "Your name", required: true, validation: { maxLength: 80 } };

const shortText = (field: string, label: string, placeholder?: string, maxLength = 120): FormFieldConfig => ({
  name: field,
  type: "text",
  label,
  placeholder,
  required: true,
  validation: { minLength: 3, maxLength, message: `Write 3 to ${maxLength} characters` },
});

const longText = (field: string, label: string, placeholder?: string): FormFieldConfig => ({
  name: field,
  type: "textarea",
  label,
  placeholder,
  required: true,
  validation: { minLength: 10, maxLength: 5000, message: "Write at least 10 characters" },
});

const sendStep = (kind: SupportFormKind): FlowStep => ({
  id: `${kind}-send`,
  asyncAction: {
    handler: `submit-${kind}`,
    loadingMessage: "Sending…",
    onSuccess: "sent",
    onError: `${kind}-failed`,
  },
});

const failedStep = (kind: SupportFormKind): FlowStep => ({
  id: `${kind}-failed`,
  message: `❌ Sorry, that didn't go through. Try again, or email us at **${SUPPORT_EMAIL}**.`,
  quickReplies: [{ label: "🔄 Try again", value: "retry", next: `${kind}-send` }, MENU_REPLY],
});

/**
 * The plugin (3.3.0) lays a form's saved draft over its defaults, and with no draft saved yet that draft holds
 * `undefined` for every field: each defaultValue was wiped (Category showed "Select…", Reply to was empty, the hidden
 * name was lost). Forms with defaults keep no draft until the plugin is fixed; the others still do.
 */
const keepDefaults = (step: FlowStep): FlowStep =>
  step.form?.fields.some((f) => f.defaultValue !== undefined) ? { ...step, form: { ...step.form, persist: false } } : step;

export function supportFormSteps(user: SupportUser): FlowStep[] {
  return formSteps(user).map(keepDefaults);
}

function formSteps(user: SupportUser): FlowStep[] {
  const origin = typeof window === "undefined" ? "https://airsend.in" : window.location.origin;
  return [
    // ── Contact support (one step)
    {
      id: "contact",
      message: "📝 Tell us what's going on and we'll reply by email.",
      form: {
        id: "contact",
        title: "Contact support",
        fields: [
          { name: "contact_category", type: "select", label: "Category", required: true, options: CATEGORIES, defaultValue: "mail" },
          shortText("contact_subject", "Subject", "e.g. Can't send from my alias"),
          longText("contact_message", "Message", "What happened, and what did you expect?"),
          emailField("contact_email", user),
          nameField("contact_name", user),
        ],
        submitLabel: "Send",
      },
      next: "contact-send",
    },

    // ── Billing question (one step)
    {
      id: "billing-form",
      message: "💳 Ask us about your plan or a payment.",
      form: {
        id: "billing",
        title: "Billing question",
        fields: [
          { name: "billing_topic", type: "radio", label: "About", required: true, options: BILLING_TOPICS },
          longText("billing_message", "Your question", "Plan, number of users, invoice month…"),
          emailField("billing_email", user),
          nameField("billing_name", user),
        ],
        submitLabel: "Send",
      },
      next: "billing-send",
    },

    // ── Feature request (one step)
    {
      id: "feature",
      message: "💡 What would make AirSend better for you?",
      form: {
        id: "feature",
        title: "Feature request",
        fields: [
          { name: "feature_area", type: "select", label: "Area", required: true, options: AREAS, defaultValue: "mail" },
          shortText("feature_title", "Your idea in a few words", "e.g. Snooze emails"),
          longText("feature_problem", "What would it help you do?", "The problem it solves, and how you'd use it"),
          emailField("feature_email", user),
          nameField("feature_name", user),
        ],
        submitLabel: "Send idea",
      },
      next: "feature-send",
    },

    // ── Report a bug: where → what happened → screenshot → review
    {
      id: "bug",
      message: "🐞 Let's report it. Four short steps; you can check everything before it's sent.",
      form: {
        id: "bug-1",
        title: "Step 1 of 4 · Where",
        fields: [
          { name: "bug_area", type: "select", label: "Area", required: true, options: AREAS, defaultValue: "mail" },
          { name: "bug_severity", type: "radio", label: "How bad is it?", required: true, options: SEVERITIES },
        ],
        submitLabel: "Next",
      },
      next: "bug-2",
    },
    {
      id: "bug-2",
      form: {
        id: "bug-2",
        title: "Step 2 of 4 · What happened",
        fields: [
          shortText("bug_summary", "Summary", "e.g. Attachments over 10 MB fail to upload"),
          longText("bug_steps", "Steps to reproduce", "1. Open…  2. Click…  3. Expected … but got …"),
        ],
        submitLabel: "Next",
      },
      next: "bug-3",
    },
    {
      id: "bug-3",
      form: user.email
        ? {
            id: "bug-3",
            title: "Step 3 of 4 · Screenshot or recording (optional)",
            description: `Up to ${TICKET_FILES.max} files: screenshots (PNG, JPEG, GIF, WebP, 10 MB each) or short recordings (MP4, WebM, MOV, 25 MB).`,
            fields: [
              { name: "bug_files", type: "file", label: "Screenshots or recordings", accept: TICKET_FILES.accept, multiple: true },
              emailField("bug_email", user),
              nameField("bug_name", user),
            ],
            submitLabel: "Review",
          }
        : {
            id: "bug-3",
            title: "Step 3 of 4 · Screenshot (optional)",
            description:
              "Paste a link to a screenshot or recording, for example a share link from Files. " +
              "Sign in to attach files to your report.",
            fields: [
              { name: "bug_screenshot", type: "url", label: "Screenshot or recording link", placeholder: "https://…" },
              emailField("bug_email", user),
              nameField("bug_name", user),
            ],
            submitLabel: "Review",
          },
      next: "bug-review",
    },
    { id: "bug-review", message: "Step 4 of 4 · Check your report", component: "bug-review" },

    // ── Domain & DNS help: domain → issue → what AirSend expects → still stuck?
    {
      id: "dns",
      message: "🌐 Let's check your domain's DNS, step by step.",
      form: {
        id: "dns-1",
        title: "Step 1 of 4 · Your domain",
        fields: [
          {
            name: "dns_domain",
            type: "text",
            label: "Domain",
            placeholder: "example.com",
            required: true,
            validation: {
              pattern: "^\\s*([A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\\.)+[A-Za-z]{2,63}\\s*$",
              message: "Enter just the domain, like example.com (no https:// or @)",
            },
          },
        ],
        submitLabel: "Next",
      },
      next: "dns-2",
    },
    {
      id: "dns-2",
      form: {
        id: "dns-2",
        title: "Step 2 of 4 · What's wrong",
        fields: [{ name: "dns_issue", type: "radio", label: "Pick the closest", required: true, options: DNS_ISSUES }],
        submitLabel: "Show the records",
      },
      next: "dns-3",
    },
    { id: "dns-3", message: "Step 3 of 4 · What AirSend expects", component: "dns-records" },
    {
      id: "dns-4",
      message: "Step 4 of 4 · Still stuck? Tell us what you see, and we'll look at the domain.",
      form: {
        id: "dns-4",
        title: "DNS help",
        fields: [
          longText("dns_details", "What do you see?", "Your DNS provider, the records you added, the status on the domain page…"),
          emailField("dns_email", user),
          nameField("dns_name", user),
        ],
        submitLabel: "Send",
      },
      next: "dns-send",
    },
    {
      id: "dns-solved",
      message: "🎉 Great! Records can take a few hours to show everywhere; press **Verify DNS records** again later if it's still pending.",
      quickReplies: [MENU_REPLY],
    },

    // ── Talk to a human: topic → details → how we reach you
    {
      id: "human",
      message: "🙋 Our team answers by email. Three quick steps:",
      form: {
        id: "human-1",
        title: "Step 1 of 3 · Topic",
        fields: [{ name: "human_category", type: "select", label: "Category", required: true, options: CATEGORIES, defaultValue: "mail" }],
        submitLabel: "Next",
      },
      next: "human-2",
    },
    {
      id: "human-2",
      form: {
        id: "human-2",
        title: "Step 2 of 3 · Details",
        fields: [
          shortText("human_subject", "Subject"),
          longText("human_message", "Message", "What happened, what you tried, what you need"),
        ],
        submitLabel: "Next",
      },
      next: "human-3",
    },
    {
      id: "human-3",
      form: {
        id: "human-3",
        title: "Step 3 of 3 · How we reach you",
        fields: [
          emailField("human_email", user),
          { name: "human_urgency", type: "radio", label: "When do you need an answer?", required: true, options: URGENCY, defaultValue: "week" },
          nameField("human_name", user),
        ],
        submitLabel: "Send to our team",
      },
      next: "human-send",
    },

    // ── Storage setup helper: provider → its checklist → open the setup page
    {
      id: "storage",
      message: "🗄️ **Storage setup helper** · Step 1 of 3: which storage will your organization use?",
      quickReplies: [
        { label: "✈️ Telegram", value: "telegram", next: "storage-telegram" },
        { label: "🪣 S3-compatible", value: "s3", next: "storage-s3" },
        { label: "📂 Google Drive", value: "google", next: "storage-google" },
      ],
    },
    {
      id: "storage-telegram",
      messages: [
        "Step 2 of 3 · **Telegram checklist**",
        [
          "1. In Telegram, message **@BotFather**, send `/newbot` and copy the bot token",
          "2. Pick a **group** or a **channel** for the files, and add the bot as an **admin**:",
          "   • group: with **Delete messages**",
          "   • channel: with **Post messages** and **Delete messages of others**",
          "3. Post any message in that chat (Telegram only keeps a day of activity for **Find my chats**)",
          "4. On the setup page paste the token, press **Check**, then **Find my chats**, or type the chat ID (`-100…`) or `@channelname`",
          "5. Files over 50 MB? Create an app at [my.telegram.org/apps](https://my.telegram.org/apps) (sign in, **API development tools**) and paste its " +
            "**API ID** and **API hash** under **Advanced**. Without them the storage is **Bot API only**: uploads up to 50 MB, downloads up to 20 MB",
        ].join("\n"),
      ],
      quickReplies: [
        { label: "Next: open setup", value: "open", next: "storage-open" },
        { label: "◀ Other storage", value: "back", next: "storage" },
      ],
    },
    {
      id: "storage-s3",
      messages: [
        "Step 2 of 3 · **S3 checklist** (Amazon S3, Cloudflare R2, MinIO, Spaces, Backblaze B2, Wasabi…)",
        [
          "1. Create a private bucket, and an access key that can read and write it (Backblaze B2: an **application key**, not the master key)",
          "2. Note the **region** and the **endpoint**; only Amazon S3 can leave the endpoint empty. Cloudflare R2: `https://<account-id>.r2.cloudflarestorage.com`, any region",
          "3. MinIO: use the **API** endpoint (not the console), reachable from the internet (`localhost` won't work), and tick **Use path-style URLs**; some other S3-compatible servers need it too",
          `4. CORS: the setup form doesn't ask for it. If the browser console shows a CORS error on upload or download, allow \`${origin}\` for GET, PUT and HEAD, and expose \`ETag\`, in the bucket's CORS rules`,
        ].join("\n"),
      ],
      quickReplies: [
        { label: "Next: open setup", value: "open", next: "storage-open" },
        { label: "◀ Other storage", value: "back", next: "storage" },
      ],
    },
    {
      id: "storage-google",
      messages: [
        "Step 2 of 3 · **Google Drive checklist**",
        [
          "Your organization brings its own Google Cloud OAuth client:",
          "1. In the [Google Cloud console](https://console.cloud.google.com/), create a project and enable the **Google Drive API**",
          "2. OAuth consent screen: audience **External**, only the `drive.file` scope, then **Publish** it (while it's in Testing, only " +
            "listed test users can connect and access stops after 7 days)",
          "3. Create an OAuth client of type **Web application**, with the **redirect URI** and **JavaScript origin** the Google Drive " +
            "setup page shows (each has a copy button)",
          "4. On that page paste the **Client ID** and **Client secret**, add a nickname if you like, and press **Connect Google Drive**; " +
            "allow access on Google's screen",
          "5. Later, *Google client invalid*: replace the client secret in **Edit storage**, or reconnect (another client must be in the same Google Cloud project)",
        ].join("\n"),
      ],
      quickReplies: [
        { label: "Next: open setup", value: "open", next: "storage-open" },
        { label: "◀ Other storage", value: "back", next: "storage" },
      ],
    },
    {
      id: "storage-open",
      message:
        `Step 3 of 3 · Open ${link("Files › Add storage", "/v2/files/configure/storage/new")} and fill in the form. ` +
        "Only organization owners and admins can add storage; everyone in the organization then uses it.",
      quickReplies: [
        { label: "✅ It's connected", value: "done", next: "storage-done" },
        { label: "📝 Still stuck", value: "stuck", next: "contact" },
        MENU_REPLY,
      ],
    },
    {
      id: "storage-done",
      message: `🎉 Done! Your files are in ${link("Files", "/v2/files")}, and ${link("Shared with me", "/v2/files/shared")} shows what others share with you.`,
      quickReplies: [MENU_REPLY],
    },

    // ── Sending, shared by every form
    ...(["contact", "billing", "feature", "bug", "dns", "human"] as const).flatMap((k) => [sendStep(k), failedStep(k)]),
    {
      id: "sent",
      message: "Anything else I can help with?",
      // Signed in, "That's all" ends the conversation and the rating card asks how we did
      quickReplies: user.email ? [MENU_REPLY, { label: "👍 That's all, thanks", value: "done" }] : [MENU_REPLY],
    },
  ];
}

// ── Sending

const str = (data: Record<string, unknown>, key: string) => String(data[key] ?? "").trim();
const label = (opts: FormFieldOption[], value: string) => opts.find((o) => o.value === value)?.label ?? value;

interface Composed {
  category: string;
  subject: string;
  rows: [string, string][];
  replyTo: string;
  name: string;
}

function compose(kind: SupportFormKind, data: Record<string, unknown>, user: SupportUser): Composed {
  const d = (key: string) => str(data, `${kind}_${key}`);
  const base = { replyTo: d("email") || user.email || "", name: d("name") || user.name || "" };
  switch (kind) {
    case "contact":
      return { ...base, category: d("category"), subject: d("subject"), rows: [["Category", label(CATEGORIES, d("category"))], ["Message", d("message")]] };
    case "billing":
      return { ...base, category: d("topic"), subject: `Billing: ${label(BILLING_TOPICS, d("topic"))}`, rows: [["Question", d("message")]] };
    case "feature":
      return { ...base, category: d("area"), subject: d("title"), rows: [["Area", label(AREAS, d("area"))], ["What it would help with", d("problem")]] };
    case "bug": {
      const files = bugFiles(data);
      return {
        ...base,
        category: d("area"),
        subject: d("summary"),
        rows: [
          ["Area", label(AREAS, d("area"))],
          ["Severity", label(SEVERITIES, d("severity"))],
          ["Steps to reproduce", d("steps")],
          files.length ? ["Attached", files.map((f) => `${f.name} (${size(f.size)})`).join(", ")] : ["Screenshot", d("screenshot") || "none"],
        ],
      };
    }
    case "dns":
      return {
        ...base,
        category: "dns",
        subject: `DNS help for ${d("domain")}`,
        rows: [["Domain", d("domain")], ["Issue", label(DNS_ISSUES, d("issue"))], ["Details", d("details")]],
      };
    case "human":
      return {
        ...base,
        category: d("category"),
        subject: d("subject"),
        rows: [["Category", label(CATEGORIES, d("category"))], ["Needed", label(URGENCY, d("urgency"))], ["Message", d("message")]],
      };
  }
}

/** The bug report's files (signed in): whatever the file field holds. */
const bugFiles = (data: Record<string, unknown>): File[] => filesFromValue(data.bug_files);

function size(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The ticket's context: the harmless facts of support-context.ts, without the address (the API knows who asks). */
function ticketContext(user: SupportUser): TicketContext {
  const { version, route, browser, os, language, org } = supportContext(user);
  return { version, route, browser, os, language, ...(org && org !== "none" ? { org } : {}) };
}

async function send(kind: SupportFormKind, data: Record<string, unknown>, user: SupportUser): Promise<FlowActionResult> {
  const c = compose(kind, data, user);
  const files = kind === "bug" ? bugFiles(data) : [];
  const problem = ticketFilesProblem(files);
  if (problem) return { status: "error", message: `❌ ${problem}` };
  const description = c.rows.map(([k, v]) => (v.includes("\n") ? `${k}:\n${v}` : `${k}: ${v}`)).join("\n");
  try {
    const ticket = await createSupportTicket(
      {
        type: kind,
        category: c.category,
        subject: c.subject,
        description,
        replyTo: c.replyTo,
        name: c.name,
        context: ticketContext(user),
        signedIn: Boolean(user.email),
      },
      files,
    );
    if (!ticket) return { status: "success", message: `✅ **Sent!** Our team will reply to **${c.replyTo}**, usually within a day.` };
    return {
      status: "success",
      message:
        `✅ **Ticket ${ticket.ref} created.** Our team will reply to **${c.replyTo}**, usually within a day. ` +
        "You can follow it under **My tickets**.",
    };
  } catch (err) {
    return { status: "error", message: err instanceof Error ? `❌ ${err.message}` : undefined };
  }
}

/** `actionHandlers` for the chat: one per form. */
export function supportActions(user: SupportUser) {
  const handler = (kind: SupportFormKind) => (data: Record<string, unknown>) => send(kind, data, user);
  return {
    "submit-contact": handler("contact"),
    "submit-billing": handler("billing"),
    "submit-feature": handler("feature"),
    "submit-bug": handler("bug"),
    "submit-dns": handler("dns"),
    "submit-human": handler("human"),
  };
}

// ── Step components (rendered inside the chat, so they use the chat's own CSS variables)

const card = "grid gap-2 rounded-xl border border-[var(--cb-border)] p-3 text-[13px] text-[var(--cb-ink)]";
const row = "grid grid-cols-[7.5rem_1fr] gap-2";
const muted = "text-[var(--cb-ink-muted)]";
const button =
  "rounded-lg border border-[var(--cb-border)] px-3 py-1.5 text-[13px] text-[var(--cb-ink)] hover:bg-[var(--cb-hover)] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cb-primary)] disabled:opacity-50";
const primary =
  "rounded-lg bg-[var(--cb-primary)] px-3 py-1.5 text-[13px] font-medium text-[var(--cb-primary-ink)] hover:opacity-90 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cb-primary)] disabled:opacity-50";

/** Buttons that lead on once; after a choice they stay disabled (the step is in the history). */
function Choices({ onComplete, choices }: { onComplete: StepComponentProps["onComplete"]; choices: [string, string, boolean?][] }) {
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Next step">
      {choices.map(([label, next, isPrimary]) => (
        <button
          key={next}
          type="button"
          disabled={chosen !== null}
          aria-pressed={chosen === next}
          className={isPrimary ? primary : button}
          onClick={() => {
            setChosen(next);
            onComplete({ status: next, next });
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function makeBugReview(user: SupportUser): ComponentType<StepComponentProps> {
  return function BugReview({ data, onComplete }) {
    const report = compose("bug", data, user);
    const ctx = contextLines(supportContext(user));
    const problem = ticketFilesProblem(bugFiles(data));
    return (
      <div className="grid gap-2.5">
        <dl className={card} aria-label="Your report">
          <div className={row}>
            <dt className={muted}>Summary</dt>
            <dd className="m-0 font-medium">{report.subject}</dd>
          </div>
          {report.rows.map(([k, v]) => (
            <div key={k} className={row}>
              <dt className={muted}>{k}</dt>
              <dd className="m-0 whitespace-pre-wrap break-words">{v}</dd>
            </div>
          ))}
          <div className={row}>
            <dt className={muted}>Reply to</dt>
            <dd className="m-0 break-all">{report.replyTo}</dd>
          </div>
        </dl>
        <dl className={card} aria-label="Attached automatically">
          <p className={`m-0 text-xs ${muted}`}>
            Attached automatically. Never passwords, cookies, tokens or the contents of your messages.
          </p>
          {ctx.map(([k, v]) => (
            <div key={k} className={row}>
              <dt className={muted}>{k}</dt>
              <dd className="m-0 break-all">{v}</dd>
            </div>
          ))}
        </dl>
        {problem && (
          <p className="m-0 text-[13px] text-red-600" role="alert">
            {problem} Choose <strong>Edit</strong> to change the files.
          </p>
        )}
        <Choices
          onComplete={onComplete}
          choices={problem ? [["Edit", "bug", true], ["Cancel", "menu"]] : [["Send report", "bug-send", true], ["Edit", "bug"], ["Cancel", "menu"]]}
        />
      </div>
    );
  };
}

interface DnsRecord {
  issue: string;
  type: string;
  host: string;
  value: string;
  check: string;
}

function dnsRecords(domain: string): DnsRecord[] {
  // What the mail server generates for a domain (apiv2 DnsRecords); the domain page shows the exact values.
  return [
    { issue: "mx", type: "MX", host: "@", value: "mail.enjoys.in, priority 5", check: `nslookup -type=MX ${domain}` },
    { issue: "spf", type: "TXT", host: "@", value: "v=spf1 include:spf.enjoys.in ~all, or add include:spf.enjoys.in to your one SPF record, before the all (other include:s are fine)", check: `nslookup -type=TXT ${domain}` },
    { issue: "dkim", type: "TXT", host: "default._domainkey", value: "v=DKIM1; k=rsa; p=… (copy it whole from the domain page)", check: `nslookup -type=TXT default._domainkey.${domain}` },
    { issue: "dmarc", type: "TXT", host: "_dmarc", value: `v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc-reports@${domain}; ruf=mailto:dmarc-failures@${domain} (or your own single v=DMARC1 record with p=none, quarantine or reject)`, check: `nslookup -type=TXT _dmarc.${domain}` },
  ];
}

function DnsRecordsStep({ data, onComplete }: StepComponentProps) {
  const domain = str(data, "dns_domain").toLowerCase() || "example.com";
  const issue = str(data, "dns_issue");
  const records = dnsRecords(domain);
  const href = (path: string) => `${window.location.origin}${path}`;
  return (
    <div className="grid gap-2.5 text-[13px] text-[var(--cb-ink)]">
      <p className="m-0">
        For <strong>{domain}</strong>, the exact values are in the <strong>DNS records</strong> table of the domain&apos;s
        page. Copy each row into your DNS provider:
      </p>
      <ul className="m-0 grid list-none gap-2 p-0">
        {records.map((r) => {
          const focus = r.issue === issue;
          return (
            <li
              key={r.issue}
              className={`${card} ${focus ? "border-[var(--cb-primary)]" : ""}`}
              aria-current={focus ? "true" : undefined}
            >
              <div className="flex items-baseline justify-between gap-2">
                <strong>
                  {r.issue.toUpperCase()} · {r.type} on <code>{r.host}</code>
                </strong>
                {focus && <span className="text-xs text-[var(--cb-primary)]">your issue</span>}
              </div>
              <code className="break-all text-xs">{r.value}</code>
              <span className={`text-xs ${muted}`}>
                Check: <code className="break-all">{r.check}</code>
              </span>
            </li>
          );
        })}
      </ul>
      {issue === "verify" && (
        <p className="m-0">
          Won&apos;t verify? MX, SPF, DKIM and DMARC must show <strong>Verified</strong>; under each one that doesn&apos;t,
          the domain page says why. DNS changes can take a few hours. Then press <strong>Verify DNS records</strong> again.
        </p>
      )}
      <p className={`m-0 ${muted}`}>
        <a className="underline" href={href("/h-panel/domains")} target="_blank" rel="noreferrer">
          Admin › Domains
        </a>{" "}
        ·{" "}
        <a className="underline" href={href("/docs/dns-records")} target="_blank" rel="noreferrer">
          DNS records guide
        </a>
      </p>
      <Choices
        onComplete={onComplete}
        choices={[
          ["✅ That fixed it", "dns-solved", true],
          ["Still stuck", "dns-4"],
        ]}
      />
    </div>
  );
}

/** `components` for the chat: the custom steps of the multi-step forms. */
export function supportComponents(user: SupportUser): Record<string, ComponentType<StepComponentProps>> {
  return { "bug-review": makeBugReview(user), "dns-records": DnsRecordsStep };
}
