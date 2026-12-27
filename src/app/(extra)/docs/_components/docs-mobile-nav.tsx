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
  Menu,
  X,
  MonitorSmartphone,
  CheckSquare,
  FileText,
  Layers,
  Video,
  Bot,
  Workflow,
  HardDrive,
} from "lucide-react";
import { useState } from "react";

const SUITE_ITEMS = [
  { title: "Tasks & Tickets", href: "/v2/tasks", icon: <CheckSquare className="h-4 w-4 text-emerald-400" /> },
  { title: "Files & Storage", href: "/v2/files", icon: <FileText className="h-4 w-4 text-amber-400" /> },
  { title: "Workspace Chat", href: "/v2/workspace", icon: <Layers className="h-4 w-4 text-indigo-400" /> },
  { title: "Airsend Meet", href: "/v2/workspace/calls", icon: <Video className="h-4 w-4 text-rose-400" /> },
  { title: "AI Meeting Bot", href: "/v2/workspace/calls", icon: <Bot className="h-4 w-4 text-cyan-400" /> },
  { title: "Workflows (Upcoming)", href: "/features#workflows", icon: <Workflow className="h-4 w-4 text-amber-400" />, badge: "Upcoming" },
];

const DOC_ITEMS = [
  { title: "Overview", href: "/docs", icon: <BookOpen className="h-4 w-4" /> },
  { title: "Getting Started", href: "/docs/getting-started", icon: <Settings className="h-4 w-4" /> },
  { title: "Account & Workspace", href: "/docs/account", icon: <Users className="h-4 w-4" /> },
  { title: "Domain Setup", href: "/docs/domain", icon: <Globe className="h-4 w-4" /> },
  { title: "DNS Records", href: "/docs/dns-records", icon: <Shield className="h-4 w-4" /> },
  { title: "Sending Emails", href: "/docs/sending-emails", icon: <Send className="h-4 w-4" /> },
  { title: "Bulk Sending", href: "/docs/bulk-sending", icon: <Mail className="h-4 w-4" /> },
  { title: "Calendar", href: "/docs/calendar", icon: <Calendar className="h-4 w-4" /> },
  { title: "Logs", href: "/docs/logs", icon: <ScrollText className="h-4 w-4" /> },
  { title: "Error Messages", href: "/docs/error-messages", icon: <AlertTriangle className="h-4 w-4" /> },
  { title: "Files Storage", href: "/docs/files-storage", icon: <HardDrive className="h-4 w-4" /> },
  { title: "IMAP & SMTP Setup", href: "/docs/imap-smtp", icon: <MonitorSmartphone className="h-4 w-4" /> },
  { title: "SMTP Response Codes", href: "/docs/smtp-codes", icon: <Server className="h-4 w-4" /> },
];

export default function DocsMobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/docs") return pathname === "/docs";
    return pathname.startsWith(href);
  };

  return (
    <div className="md:hidden mb-6">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-full border border-black/[0.09] bg-white px-3.5 py-2 text-xs font-medium text-[#0f0f10] dark:border-white/[0.1] dark:bg-[#131318] dark:text-[#f5f4f6]"
      >
        {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        Docs Menu &amp; Suite Apps
      </button>

      {open && (
        <div className="mt-3 space-y-4 rounded-2xl border border-black/[0.08] bg-white p-4 shadow-xl dark:border-white/[0.1] dark:bg-[#131318]">
          <div>
            <span className="mb-2 block px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#827e85]">
              Suite Products (v2.9)
            </span>
            <div className="grid grid-cols-2 gap-1">
              {SUITE_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-normal text-[#3d3a40] hover:bg-black/[0.04] dark:text-[#d4d2d8] dark:hover:bg-white/[0.06]"
                >
                  {item.icon}
                  <span className="truncate">{item.title}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="border-t border-black/[0.07] pt-3 dark:border-white/[0.08]">
            <span className="mb-2 block px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#827e85]">
              Documentation &amp; API
            </span>
            <div className="space-y-0.5">
              {DOC_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs transition-colors",
                    isActive(item.href)
                      ? "bg-black/[0.06] font-medium text-[#0f0f10] dark:bg-white/[0.09] dark:text-white"
                      : "font-normal text-[#5f5d60] hover:bg-black/[0.04] hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:bg-white/[0.05] dark:hover:text-white"
                  )}
                >
                  {item.icon}
                  <span>{item.title}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}