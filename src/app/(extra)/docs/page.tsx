import { pageMetadata } from "@/lib/meta/MetaTags";
import Link from "next/link";
import {
  Globe,
  Shield,
  Server,
  Users,
  Calendar,
  ScrollText,
  AlertTriangle,
  Send,
  Settings,
  ArrowRight,
  MonitorSmartphone,
  CheckSquare,
  FileText,
  Layers,
  Video,
  Bot,
  Workflow,
  Sparkles,
  Mail,
} from "lucide-react";
import { APP_VERSION } from "@/constants/version";
import { cn } from "@/lib/utils";

const SUITE_PRODUCTS = [
  {
    title: "Tasks & Ticket Tracker",
    description: "Manage tickets, sprint tasks, and Kaneo Kanban boards with custom stages.",
    href: "/v2/tasks",
    icon: <CheckSquare className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />,
    badge: "v2.9",
  },
  {
    title: "Files & Cloud Drive",
    description: "Upload, preview documents, organize media, and securely share team attachments.",
    href: "/v2/files",
    icon: <FileText className="h-4 w-4 text-amber-700 dark:text-amber-400" />,
    badge: "v2.9",
  },
  {
    title: "Workspace (Slack + Teams)",
    description: "Team chat channels, direct messages, voice rooms, typing indicators, and threads.",
    href: "/v2/workspace",
    icon: <Layers className="h-4 w-4 text-indigo-700 dark:text-indigo-400" />,
    badge: "v2.9",
  },
  {
    title: "Airsend Meet",
    description: "Google Meet-grade video conferencing, instant room codes, and whiteboard.",
    href: "/v2/workspace/calls",
    icon: <Video className="h-4 w-4 text-rose-700 dark:text-rose-400" />,
    badge: "v2.9",
  },
  {
    title: "AI Meeting Bot",
    description: "Automated meeting attendee that transcribes audio, summarizes, and logs tasks.",
    href: "/v2/workspace/calls",
    icon: <Bot className="h-4 w-4 text-violet-700 dark:text-violet-400" />,
    badge: "v2.9",
  },
  {
    title: "Workflows & Automations",
    description: "Low-code DAG visual pipelines, triggers, and multi-service automation engine.",
    href: "/features#workflows",
    icon: <Workflow className="h-4 w-4 text-[#6d55c7] dark:text-[#b2a1ff]" />,
    badge: "Upcoming",
    upcoming: true,
  },
];

const sections = [
  {
    title: "Getting Started",
    description: "Set up your account and start using Airsend in minutes.",
    href: "/docs/getting-started",
    icon: <Settings className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
  {
    title: "Account & Workspace",
    description: "Create accounts, manage workspaces, and generate API keys.",
    href: "/docs/account",
    icon: <Users className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
  {
    title: "Domain Setup",
    description: "Add and verify your custom domain for sending emails.",
    href: "/docs/domain",
    icon: <Globe className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
  {
    title: "DNS Records",
    description: "Configure MX, SPF, DKIM, DMARC, and PTR records for email authentication.",
    href: "/docs/dns-records",
    icon: <Shield className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
  {
    title: "Sending Emails",
    description: "Learn how to compose, send, and manage emails with Airsend.",
    href: "/docs/sending-emails",
    icon: <Send className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
  {
    title: "Bulk Sending",
    description: "Guidelines for sending at scale while maintaining deliverability.",
    href: "/docs/bulk-sending",
    icon: <Mail className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
  {
    title: "Calendar",
    description: "Manage events and scheduling with the built-in calendar.",
    href: "/docs/calendar",
    icon: <Calendar className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
  {
    title: "Logs",
    description: "Track activity, email delivery, and bounce logs.",
    href: "/docs/logs",
    icon: <ScrollText className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
  {
    title: "Error Messages",
    description: "Understand common email server errors and how to resolve them.",
    href: "/docs/error-messages",
    icon: <AlertTriangle className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
  {
    title: "IMAP & SMTP Setup",
    description: "Configure email clients with IMAP and SMTP server settings.",
    href: "/docs/imap-smtp",
    icon: <MonitorSmartphone className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
  {
    title: "SMTP Response Codes",
    description: "Complete reference of SMTP status codes and their meanings.",
    href: "/docs/smtp-codes",
    icon: <Server className="h-4 w-4 text-[#0f0f10] dark:text-[#e5e3ea]" />,
  },
];

export const metadata = pageMetadata("docs");

export default function DocsHome() {
  return (
    <div className="space-y-12">
      {/* Header */}
      <div className="space-y-4 border-b border-black/[0.07] pb-8 dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-[-0.04em] text-[#0f0f10] md:text-5xl dark:text-white">
            Airsend Documentation
          </h1>
          <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-[#f4f1f2] px-2.5 py-0.5 text-xs font-medium text-[#3d3a40] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#d4d2d8]">
            v{APP_VERSION}
          </span>
        </div>
        <p className="max-w-2xl text-base font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
          Everything you need to build, deliver, and collaborate with Airsend. From custom domain DNS authentication to workspace channels, video calls, ticket tracking, and automated workflows.
        </p>
      </div>

      {/* Suite Products */}
      <div className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-[-0.02em] text-[#0f0f10] dark:text-white">
            <Sparkles className="size-4 text-[#6d55c7] dark:text-[#9580ff]" /> Suite Products &amp; Tools
          </h2>
          <p className="mt-1 text-xs font-normal text-[#827e85]">
            Integrated collaboration apps powered by Airsend Suite v{APP_VERSION}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SUITE_PRODUCTS.map((item) => (
            <Link key={item.title} href={item.href} className="group">
              <div
                className={cn(
                  "flex h-full flex-col justify-between rounded-2xl border p-5 transition-all",
                  item.upcoming
                    ? "border-[#6d55c7]/25 bg-[#f4f1f2]/65 hover:border-[#6d55c7]/45 dark:border-[#9580ff]/25 dark:bg-[#14131c]"
                    : "border-black/[0.08] bg-white hover:border-black/[0.18] dark:border-white/[0.09] dark:bg-[#111117] dark:hover:border-white/[0.2]"
                )}
              >
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex size-9 items-center justify-center rounded-xl border border-black/[0.07] bg-[#fafafa] dark:border-white/[0.09] dark:bg-white/[0.04]">
                      {item.icon}
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]",
                        item.upcoming
                          ? "border-[#6d55c7]/25 bg-[#6d55c7]/10 text-[#6d55c7] dark:border-[#9580ff]/30 dark:text-[#b7a7ff]"
                          : "border-black/[0.08] bg-[#f4f1f2] text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#d4d2d8]"
                      )}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#0f0f10] dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs font-normal leading-relaxed text-[#5f5d60] dark:text-[#9c9aa2]">
                    {item.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-black/[0.06] pt-3 text-xs font-medium text-[#5f5d60] group-hover:text-[#0f0f10] dark:border-white/[0.07] dark:text-[#9c9aa2] dark:group-hover:text-white">
                  <span>{item.upcoming ? "View Roadmap" : "Open App"}</span>
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Core Guides */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#0f0f10] dark:text-white">
            Email Delivery &amp; Infrastructure Guides
          </h2>
          <p className="mt-1 text-xs font-normal text-[#827e85]">
            Set up DNS records, configure SMTP/IMAP clients, review error codes, and audit logs
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {sections.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              className="group rounded-2xl border border-black/[0.08] bg-white p-5 transition-colors hover:border-black/[0.18] dark:border-white/[0.09] dark:bg-[#111117] dark:hover:border-white/[0.2]"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 items-center justify-center rounded-xl border border-black/[0.07] bg-[#fafafa] dark:border-white/[0.09] dark:bg-white/[0.04]">
                    {section.icon}
                  </div>
                  <h3 className="text-sm font-semibold text-[#0f0f10] dark:text-white">
                    {section.title}
                  </h3>
                </div>
                <ArrowRight className="size-4 text-[#827e85] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0f0f10] dark:group-hover:text-white" />
              </div>
              <p className="mt-3 text-xs font-normal leading-relaxed text-[#5f5d60] dark:text-[#9c9aa2]">
                {section.description}
              </p>
            </Link>
          ))}
        </div>
      </div>

      {/* Interactive API Helper Banner */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-black/[0.08] bg-[#f4f1f2] p-6 sm:flex-row dark:border-white/[0.1] dark:bg-[#13131b]">
        <div>
          <h4 className="text-sm font-semibold text-[#0f0f10] dark:text-white">
            Looking for interactive API documentation?
          </h4>
          <p className="mt-1 max-w-xl text-xs font-normal text-[#5f5d60] dark:text-[#a2a0a6]">
            Explore our interactive endpoints for sending transactional emails, retrieving logs, managing domains, and listening to real-time webhook events.
          </p>
        </div>
        <Link
          href="/docs/getting-started"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-[#0f0f10] px-5 text-xs font-medium text-white transition-colors hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
        >
          <span>View API Reference</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </div>
  );
}
