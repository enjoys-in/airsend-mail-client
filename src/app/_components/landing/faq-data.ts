// Landing-page FAQ. Plain module (no "use client") so the server page can also feed it to the FAQPage JSON-LD.
export interface FAQItem {
  question: string
  answer: string
}

export const faqs: FAQItem[] = [
  {
    question: "Can I use Airsend with Claude, ChatGPT or other AI assistants?",
    answer: "Yes. Add https://calender.airsend.in/mcp as a custom connector in Claude, ChatGPT or any MCP-compatible assistant, sign in to Airsend and click Allow. The assistant can then read your calendar, schedule and update events, and check when teammates are free. Your mail can be connected too, from Settings → AI connectors, with the permissions you choose (read-only by default). Tools like Claude Code or Cursor can use a personal API key from the same page instead. You can remove an assistant's access at any time.",
  },
  {
    question: "Where are my files stored?",
    answer: "In storage your organization connects: an Amazon S3 or S3-compatible bucket, Google Drive, or a Telegram group or channel, each with your organization's own credentials. Files lets you upload whole folders with resumable uploads, preview and search your files, share them with people or by link with an optional expiry date and password, and restore anything you delete from Trash for 30 days.",
  },
  {
    question: "Does Airsend have a desktop app?",
    answer: "Yes. Airsend Desktop is available for 64-bit Windows 10 and 11 with mail and offline reading, calendar, contacts, files, Workspace chat, and calls and meetings in one window. Download and run airsend-mail-windows-x64-setup.exe from the home page (a portable zip is also on the release page). You can also connect Apple Mail, Outlook, or Thunderbird using IMAP and SMTP.",
  },
  {
    question: "Can I use my own domain for email?",
    answer: "Yes! You can easily configure your own domain for sending emails. Our platform provides step-by-step guidance for DNS setup, DKIM configuration, and SPF records. This helps maintain your brand consistency and improves deliverability rates.",
  },
  {
    question: "What is email verification and why is it important?",
    answer: "Email verification is a crucial process that validates email addresses before sending. It helps prevent bounces, protects your sender reputation, and ensures high deliverability rates. Our system automatically verifies addresses and provides detailed analytics.",
  },
  {
    question: "How secure is your email service?",
    answer: "We implement enterprise-grade security measures including TLS encryption, two-factor authentication, and regular security audits. Your data is protected by multiple layers of security, and we comply with major privacy regulations worldwide.",
  },
]
