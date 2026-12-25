"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  Mail,
  Globe,
  Shield,
  Server,
  Users,
  Calendar,
  ScrollText,
  AlertTriangle,
  Send,
  Settings,
  ChevronDown,
  ChevronRight,
  MonitorSmartphone,
  CheckSquare,
  FileText,
  Layers,
  Video,
  Bot,
  Workflow,
  Sparkles,
  HardDrive,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  title: string;
  href: string;
  icon: React.ReactNode;
  badge?: string;
  badgeVariant?: "blue" | "amber" | "emerald";
  external?: boolean;
  children?: { title: string; href: string }[];
}

const SUITE_NAV_ITEMS: NavItem[] = [
  {
    title: "Tasks & Tickets",
    href: "/v2/tasks",
    icon: <CheckSquare className="h-4 w-4 text-emerald-400" />,
    badge: "v2.9",
    badgeVariant: "emerald",
  },
  {
    title: "Files & Storage",
    href: "/v2/files",
    icon: <FileText className="h-4 w-4 text-amber-400" />,
    badge: "v2.9",
    badgeVariant: "emerald",
  },
  {
    title: "Workspace Chat",
    href: "/v2/workspace",
    icon: <Layers className="h-4 w-4 text-indigo-400" />,
    badge: "v2.9",
    badgeVariant: "emerald",
  },
  {
    title: "Airsend Meet",
    href: "/v2/workspace/calls",
    icon: <Video className="h-4 w-4 text-rose-400" />,
    badge: "v2.9",
    badgeVariant: "emerald",
  },
  {
    title: "AI Meeting Bot",
    href: "/v2/workspace/calls",
    icon: <Bot className="h-4 w-4 text-cyan-400" />,
    badge: "v2.9",
    badgeVariant: "emerald",
  },
  {
    title: "Workflows & DAG",
    href: "/features#workflows",
    icon: <Workflow className="h-4 w-4 text-amber-400" />,
    badge: "Upcoming",
    badgeVariant: "amber",
  },
];

const DOCS_NAV_ITEMS: NavItem[] = [
  {
    title: "Overview",
    href: "/docs",
    icon: <BookOpen className="h-4 w-4" />,
  },
  {
    title: "Getting Started",
    href: "/docs/getting-started",
    icon: <Settings className="h-4 w-4" />,
  },
  {
    title: "Account & Workspace",
    href: "/docs/account",
    icon: <Users className="h-4 w-4" />,
    children: [
      { title: "Create Account", href: "/docs/account#create-account" },
      { title: "Workspace", href: "/docs/account#workspace" },
      { title: "API Keys", href: "/docs/account#api-keys" },
    ],
  },
  {
    title: "Domain Setup",
    href: "/docs/domain",
    icon: <Globe className="h-4 w-4" />,
    children: [
      { title: "Add Domain", href: "/docs/domain#add-domain" },
      { title: "Verify Domain", href: "/docs/domain#verify-domain" },
      { title: "Domain Settings", href: "/docs/domain#domain-settings" },
    ],
  },
  {
    title: "DNS Records",
    href: "/docs/dns-records",
    icon: <Shield className="h-4 w-4" />,
    children: [
      { title: "MX Record", href: "/docs/dns-records#mx" },
      { title: "SPF Record", href: "/docs/dns-records#spf" },
      { title: "DKIM Record", href: "/docs/dns-records#dkim" },
      { title: "DMARC Record", href: "/docs/dns-records#dmarc" },
      { title: "Other Records", href: "/docs/dns-records#other-records" },
      { title: "PTR Record", href: "/docs/dns-records#ptr" },
    ],
  },
  {
    title: "Sending Emails",
    href: "/docs/sending-emails",
    icon: <Send className="h-4 w-4" />,
    children: [
      { title: "Compose & Send", href: "/docs/sending-emails#compose" },
      { title: "Attachments", href: "/docs/sending-emails#attachments" },
      { title: "Templates", href: "/docs/sending-emails#templates" },
      { title: "Requirements", href: "/docs/sending-emails#requirements" },
    ],
  },
  {
    title: "Bulk Sending",
    href: "/docs/bulk-sending",
    icon: <Mail className="h-4 w-4" />,
    children: [
      { title: "Warmup", href: "/docs/bulk-sending#warmup" },
      { title: "Best Practices", href: "/docs/bulk-sending#best-practices" },
      { title: "Mailing Lists", href: "/docs/bulk-sending#mailing-lists" },
    ],
  },
  {
    title: "Calendar",
    href: "/docs/calendar",
    icon: <Calendar className="h-4 w-4" />,
    children: [
      { title: "Using the Calendar", href: "/docs/calendar#using-the-calendar" },
      { title: "Calendar Service", href: "/docs/calendar#calendar-service" },
      { title: "Base URL", href: "/docs/calendar#base-url" },
      { title: "Authentication", href: "/docs/calendar#authentication" },
      { title: "Request access", href: "/docs/calendar#request-access" },
      { title: "Quick start", href: "/docs/calendar#quick-start" },
      { title: "Events", href: "/docs/calendar#events" },
      { title: "Sync", href: "/docs/calendar#sync" },
      { title: "RSVP", href: "/docs/calendar#rsvp" },
      { title: "Subscriptions", href: "/docs/calendar#subscriptions" },
      { title: "Availability", href: "/docs/calendar#availability" },
      { title: "CalDAV & ICS", href: "/docs/calendar#caldav" },
      { title: "API reference", href: "/docs/calendar#reference" },
      { title: "Errors", href: "/docs/calendar#errors" },
    ],
  },
  {
    title: "Logs",
    href: "/docs/logs",
    icon: <ScrollText className="h-4 w-4" />,
    children: [
      { title: "Activity Logs", href: "/docs/logs#activity-logs" },
      { title: "Email Logs", href: "/docs/logs#email-logs" },
      { title: "Bounce Logs", href: "/docs/logs#bounce-logs" },
    ],
  },
  {
    title: "Error Messages",
    href: "/docs/error-messages",
    icon: <AlertTriangle className="h-4 w-4" />,
    children: [
      { title: "Common Errors", href: "/docs/error-messages#common-errors" },
      { title: "Bounce Types", href: "/docs/error-messages#bounce-types" },
    ],
  },
  {
    title: "Files Storage",
    href: "/docs/files-storage",
    icon: <HardDrive className="h-4 w-4" />,
    children: [
      { title: "Resumable Uploads", href: "/docs/files-storage#uploads" },
      { title: "Bucket CORS", href: "/docs/files-storage#bucket-cors" },
      { title: "Google Drive Client", href: "/docs/files-storage#google-drive" },
      { title: "Telegram App", href: "/docs/files-storage#telegram-app" },
    ],
  },
  {
    title: "IMAP & SMTP Setup",
    href: "/docs/imap-smtp",
    icon: <MonitorSmartphone className="h-4 w-4" />,
    children: [
      { title: "IMAP Configuration", href: "/docs/imap-smtp#imap" },
      { title: "SMTP Configuration", href: "/docs/imap-smtp#smtp" },
      { title: "Email Clients", href: "/docs/imap-smtp#email-clients" },
    ],
  },
  {
    title: "SMTP Response Codes",
    href: "/docs/smtp-codes",
    icon: <Server className="h-4 w-4" />,
    children: [
      { title: "2xx Success", href: "/docs/smtp-codes#2xx" },
      { title: "4xx Temporary", href: "/docs/smtp-codes#4xx" },
      { title: "5xx Permanent", href: "/docs/smtp-codes#5xx" },
    ],
  },
];

export default function DocsSidebar() {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const toggleExpand = (href: string) => {
    setExpanded((prev) => ({ ...prev, [href]: !prev[href] }));
  };

  const isActive = (href: string) => {
    if (href === "/docs") return pathname === "/docs";
    return pathname.startsWith(href);
  };

  return (
    <aside className="hidden md:block w-72 shrink-0 border-r border-neutral-200/70 dark:border-white/10 bg-white/80 dark:bg-[#0e1015]/95 backdrop-blur-md overflow-y-auto h-[calc(100vh-4rem)] sticky top-16 custom-scrollbar">
      <nav className="p-4 space-y-6">
        {/* Section 1: Suite Products */}
        <div>
          <div className="flex items-center justify-between px-2 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Suite Products
            </span>
            <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-blue-500/30 text-blue-500">
              v2.9
            </Badge>
          </div>
          <div className="space-y-0.5">
            {SUITE_NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-colors text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/5"
              >
                <div className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.title}</span>
                </div>
                {item.badge && (
                  <span
                    className={cn(
                      "text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border",
                      item.badgeVariant === "amber"
                        ? "bg-amber-500/10 text-amber-500 border-amber-500/30"
                        : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>

        {/* Section 2: Core Documentation */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2 px-2">
            Documentation &amp; API
          </p>
          <div className="space-y-0.5">
            {DOCS_NAV_ITEMS.map((item) => (
              <div key={item.href}>
                <div className="flex items-center">
                  <Link
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2.5 px-2.5 py-1.5 text-xs rounded-lg flex-1 transition-colors",
                      isActive(item.href)
                        ? "bg-blue-500/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 font-medium"
                        : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/5"
                    )}
                  >
                    {item.icon}
                    <span>{item.title}</span>
                  </Link>
                  {item.children && (
                    <button
                      onClick={() => toggleExpand(item.href)}
                      className="p-1 rounded hover:bg-neutral-200/50 dark:hover:bg-white/5"
                      aria-label="Toggle Subsections"
                    >
                      {expanded[item.href] || isActive(item.href) ? (
                        <ChevronDown className="h-3 w-3 text-neutral-400" />
                      ) : (
                        <ChevronRight className="h-3 w-3 text-neutral-400" />
                      )}
                    </button>
                  )}
                </div>
                {item.children && (expanded[item.href] || isActive(item.href)) && (
                  <div className="ml-5 mt-1 space-y-0.5 border-l border-neutral-200 dark:border-white/10 pl-2">
                    {item.children.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href}
                        className="block px-2 py-1 text-[11px] text-neutral-600 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors rounded"
                      >
                        {child.title}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </nav>
    </aside>
  );
}