/**
 * Single source of truth for the SEO copy of every public page.
 *
 * Three things read it, so they can never drift apart:
 *   - `pageMetadata(key)` in ./MetaTags (title, description, canonical, og/twitter tags)
 *   - the `/og` image route (the card text on social previews, looked up by key)
 *   - `app/sitemap.ts` (every entry is listed)
 *
 * Keep `title` under ~60 characters and `description` under ~160, or Google truncates them. `title` is the bare page
 * title: the root layout's title template appends " | Airsend".
 */
export type PageSeo = {
  /** Public path, starts with "/". */
  path: string;
  title: string;
  description: string;
  /** Page-specific keywords, merged with the site-wide list. */
  keywords?: string[];
  /** Small label above the title on the generated social card. */
  label?: string;
  /** Sitemap hints. */
  priority?: number;
  changeFrequency?: "daily" | "weekly" | "monthly" | "yearly";
};

export const PAGES = {
  home: {
    path: "/",
    title: "Airsend – Email, Calendar, Tasks & Meet in One Workspace",
    description:
      "Privacy-first custom-domain email — plus calendar, contacts, tasks, files, Workspace chat and video meetings in one place.",
    label: "Email · Calendar · Tasks · Files · Meet",
    priority: 1,
    changeFrequency: "weekly",
  },
  about: {
    path: "/about",
    title: "About Airsend",
    description:
      "AirSend is an email and workspace suite for small businesses, startups, organizations and developers: custom domain email, calendar, tasks, files, chat and meetings.",
    label: "About us",
    priority: 0.6,
    changeFrequency: "yearly",
  },
  features: {
    path: "/features",
    title: "Features: Mail, Tasks, Files, Chat, Meet & AI Bot",
    description:
      "Every tool your team needs in one workspace: custom-domain mail, calendar, Kanban tasks, cloud files, Slack-style chat, video meetings and an AI meeting bot.",
    keywords: ["airsend features", "email and calendar suite", "kanban task board", "cloud file storage", "video conferencing", "ai meeting bot"],
    label: "Features",
    priority: 0.9,
    changeFrequency: "monthly",
  },
  pricing: {
    path: "/pricing",
    title: "Pricing Plans & Comparison",
    description:
      "Transparent pricing for Airsend: Mail, Tasks, Files, Workspace and Meet, with a Free tier and Startup, Scaler, Professional and Teams plans.",
    keywords: ["airsend pricing", "email hosting pricing", "free email hosting", "business email plans"],
    label: "Pricing",
    priority: 0.9,
    changeFrequency: "monthly",
  },
  faq: {
    path: "/faq",
    title: "Frequently Asked Questions",
    description:
      "Answers about Airsend pricing, cancelling, team credits and security.",
    label: "FAQ",
    priority: 0.5,
    changeFrequency: "monthly",
  },
  changeLogs: {
    path: "/change-logs",
    title: "Changelog: What's New in Airsend",
    description:
      "Every Airsend release: new features across Mail, Calendar, Tasks, Files, Workspace and Meet, plus improvements and bug fixes.",
    keywords: ["airsend changelog", "airsend release notes"],
    label: "Changelog",
    priority: 0.5,
    changeFrequency: "weekly",
  },
  howWeHandleMails: {
    path: "/how-we-handle-mails",
    title: "How We Handle Emails",
    description:
      "A technical overview of the Airsend email pipeline: security, anti-spam filtering and delivery, from the first SMTP handshake to your inbox.",
    keywords: ["email architecture", "email security pipeline", "anti-spam filtering"],
    label: "Under the hood",
    priority: 0.6,
    changeFrequency: "yearly",
  },
  privacy: {
    path: "/privacy-policy",
    title: "Privacy Policy",
    description: "How Airsend collects, uses and protects your data.",
    label: "Legal",
    priority: 0.3,
    changeFrequency: "yearly",
  },
  terms: {
    path: "/terms",
    title: "Terms & Conditions",
    description: "The terms and conditions for using Airsend.",
    label: "Legal",
    priority: 0.3,
    changeFrequency: "yearly",
  },
  refundPolicy: {
    path: "/refund-policy",
    title: "Refund Policy",
    description:
      "Airsend's cancellation and 14-day refund policy for paid subscriptions, upgrades, and billing inquiries.",
    label: "Legal",
    priority: 0.3,
    changeFrequency: "yearly",
  },

  // ───────── Docs ─────────
  docs: {
    path: "/docs",
    title: "Documentation",
    description:
      "Airsend documentation: set up your domain and DNS, send email with the web app or API, connect IMAP/SMTP clients, and use Calendar, Tasks, Files and Meet.",
    keywords: ["airsend docs", "airsend documentation", "email api documentation"],
    label: "Docs",
    priority: 0.8,
    changeFrequency: "weekly",
  },
  "docs/getting-started": {
    path: "/docs/getting-started",
    title: "API Authorization & Playground — Airsend Docs",
    description:
      "Authenticate with the Airsend API and try requests in the interactive playground. Includes rate limits and realtime socket notes. Currently in beta.",
    keywords: ["email api authentication", "airsend api"],
    label: "Docs · API",
    priority: 0.7,
    changeFrequency: "monthly",
  },
  "docs/account": {
    path: "/docs/account",
    title: "Account & Workspace — Airsend Docs",
    description:
      "Create your Airsend account, manage workspaces and generate API keys for integrations.",
    label: "Docs · Account",
    priority: 0.6,
    changeFrequency: "monthly",
  },
  "docs/domain": {
    path: "/docs/domain",
    title: "Domain Setup — Airsend Docs",
    description:
      "Add your custom domain to Airsend and configure it for reliable email sending and receiving.",
    keywords: ["custom domain email setup"],
    label: "Docs · Domains",
    priority: 0.7,
    changeFrequency: "monthly",
  },
  "docs/dns-records": {
    path: "/docs/dns-records",
    title: "DNS Records: SPF, DKIM, DMARC & MX — Airsend Docs",
    description:
      "Configure the DNS records that authenticate your email and keep delivery reliable: MX, SPF, DKIM and DMARC.",
    keywords: ["SPF DKIM DMARC setup", "email dns records", "mx record setup"],
    label: "Docs · DNS",
    priority: 0.7,
    changeFrequency: "monthly",
  },
  "docs/files-storage": {
    path: "/docs/files-storage",
    title: "Files Storage & Bucket CORS — Airsend Docs",
    description:
      "How AirSend Files uploads large files in resumable chunks, the CORS rules an S3-compatible bucket needs, and your own Google Drive client and Telegram app.",
    keywords: ["s3 bucket cors", "resumable uploads", "google drive oauth client", "telegram api id"],
    label: "Docs · Files",
    priority: 0.6,
    changeFrequency: "monthly",
  },
  "docs/sending-emails": {
    path: "/docs/sending-emails",
    title: "Sending Emails — Airsend Docs",
    description:
      "Compose, send and manage emails with Airsend, through the web interface and through the API.",
    label: "Docs · Sending",
    priority: 0.7,
    changeFrequency: "monthly",
  },
  "docs/bulk-sending": {
    path: "/docs/bulk-sending",
    title: "Bulk Sending Best Practices — Airsend Docs",
    description:
      "Guidelines for sending email at scale while keeping deliverability high and protecting your domain reputation.",
    keywords: ["bulk email best practices", "email deliverability"],
    label: "Docs · Bulk sending",
    priority: 0.6,
    changeFrequency: "monthly",
  },
  "docs/imap-smtp": {
    path: "/docs/imap-smtp",
    title: "IMAP & SMTP Setup — Airsend Docs",
    description:
      "Connect your Airsend mailbox to Thunderbird, Outlook, Apple Mail or any standard email client using IMAP for receiving and SMTP for sending.",
    keywords: ["imap settings", "smtp settings", "configure email client"],
    label: "Docs · IMAP & SMTP",
    priority: 0.7,
    changeFrequency: "monthly",
  },
  "docs/calendar": {
    path: "/docs/calendar",
    title: "Calendar — Airsend Docs",
    description:
      "Use the Airsend calendar and integrate with its service: JMAP for events and calendars, REST for RSVP, subscriptions and availability, CalDAV and ICS for native clients.",
    keywords: ["caldav", "jmap calendar", "ics calendar feed"],
    label: "Docs · Calendar",
    priority: 0.6,
    changeFrequency: "monthly",
  },
  "docs/logs": {
    path: "/docs/logs",
    title: "Logs — Airsend Docs",
    description:
      "Monitor email delivery, bounces and account events in your workspace to troubleshoot issues and understand your email performance.",
    label: "Docs · Logs",
    priority: 0.5,
    changeFrequency: "monthly",
  },
  "docs/error-messages": {
    path: "/docs/error-messages",
    title: "Email Error Messages Explained — Airsend Docs",
    description:
      "Understand common error messages from email servers and learn how to resolve them. They appear in your email logs and bounce notifications.",
    keywords: ["email bounce errors", "smtp error messages"],
    label: "Docs · Errors",
    priority: 0.5,
    changeFrequency: "monthly",
  },
  "docs/smtp-codes": {
    path: "/docs/smtp-codes",
    title: "SMTP Response Codes Reference — Airsend Docs",
    description:
      "Complete reference of the SMTP status codes mail servers return, to help you diagnose delivery issues.",
    keywords: ["smtp status codes", "smtp reply codes", "smtp 550", "smtp 421"],
    label: "Docs · SMTP codes",
    priority: 0.5,
    changeFrequency: "monthly",
  },
} as const satisfies Record<string, PageSeo>;

export type PageKey = keyof typeof PAGES;

export const PAGE_LIST = Object.entries(PAGES) as [PageKey, PageSeo][];
