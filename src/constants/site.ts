import { __config } from "./config"

export type SiteConfigType = typeof SiteConfig

export const SiteConfig = {
    name: "Airsend",
    apiUrl: __config.APP.APP_URL,
    url: "https://airsend.in",
    // Kept under 160 characters: that is where Google cuts the snippet. Mirrors the landing page hero + feature suite.
    description:
        "Privacy-first custom-domain email — plus calendar, contacts, tasks, files, Workspace chat and video meetings in one place.",
    tagline: "Secure Email, Calendar & Workspace — All in One",
    /** Brand colour. Used for the browser UI colour and the Discord embed stripe (Discord reads `theme-color`). */
    themeColor: "#5a61ff",
    locale: "en_US",
    /** X/Twitter handles for `twitter:site` / `twitter:creator`. */
    twitter: { site: "@AirsendMail", creator: "@mullayam06" },
    mainNav: [
        {
            title: "Home",
            href: "/",
        },
    ],
    links: {
        docs: __config.APP.APP_URL,
        twitter: "https://x.com/AirsendMail",
        github: "https://github.com/AirsendMail",
    },
    ServerName: "Airsend - Powered by ENJOYS",
    Keywords: [
        // Core brand & product
        "airsend",
        "airsend mail",
        "airsend email",
        "airsend email service",

        // Email service — primary
        "email service provider",
        "secure email service",
        "private email provider",
        "encrypted email service",
        "custom domain email",
        "business email hosting",
        "professional email service",
        "email hosting provider",
        "cloud email service",
        "managed email service",

        // Email service — comparisons & alternatives
        "sendgrid alternative",
        "resend alternative",
        "mailchimp alternative",
        "postmark alternative",
        "mailgun alternative",
        "amazon ses alternative",
        "protonmail alternative",
        "tutanota alternative",
        "fastmail alternative",
        "zoho mail alternative",
        "gmail alternative",
        "outlook alternative",

        // Transactional & API email
        "transactional email service",
        "email API",
        "email API provider",
        "REST email API",
        "send email via API",
        "developer email platform",
        "email delivery service",
        "email infrastructure",
        "email deliverability",
        "SMTP relay service",
        "SMTP email provider",

        // Desktop app & AI connectors (MCP)
        "desktop email client",
        "Windows email app",
        "MCP email server",
        "AI email connector",
        "email for Claude and ChatGPT",
        "shared mailboxes",
        "send-as aliases",
        "cloud file storage",

        // IMAP/SMTP/email client
        "IMAP email client",
        "SMTP email sender",
        "webmail client",
        "web email client",
        "online email client",
        "desktop email client alternative",
        "sync emails across devices",
        "send and receive emails",
        "email inbox management",
        "unified inbox",

        // Security & privacy
        "end-to-end encrypted email",
        "zero-knowledge email",
        "privacy-first email",
        "GDPR compliant email",
        "secure mail server",
        "PGP email encryption",
        "self-hosted email",
        "on-premise email server",

        // Files, meetings & team workspace
        "business email hosting",
        "team email workspace",
        "S3 file storage",
        "Google Drive integration",
        "video meetings",
        "HD video calls",
        "real-time team chat",
        "file sharing for teams",
        "email logs and analytics",
        "role-based access control",
        "two-factor authentication email",
        "passkey sign in",

        // Calendar & scheduling
        "CalDAV calendar",
        "calendar integration",
        "online calendar app",
        "schedule meetings",
        "shared calendar for teams",
        "event reminders",
        "calendar sharing",
        "iCalendar sync",

        // Workspace & collaboration
        "team collaboration platform",
        "workspace collaboration tool",
        "team communication",
        "real-time collaboration",
        "team messaging",
        "project management tool",
        "task manager",
        "workflow automation",

        // Developer & technical
        "open source email",
        "email for developers",
        "email webhook",
        "email parsing",
        "email forwarding service",
        "catch-all email",
        "email routing",
        "SPF DKIM DMARC",
        "email authentication",
        "email DNS setup",
    ]
}

