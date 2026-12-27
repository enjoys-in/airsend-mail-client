"use client";

import { useState } from "react";
import {
  Archive,
  ChevronDown,
  ChevronRight,
  Clock,
  FilePenLine,
  Folder,
  FolderPlus,
  Inbox,
  PanelLeftClose,
  PenSquare,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  Tag,
  Trash2,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarFooter } from "./desktop-shell";

const FOLDERS = [
  { label: "Inbox", icon: Inbox, color: "text-[#096de3] dark:text-[#66a2e8]" },
  { label: "Starred", icon: Star, color: "text-amber-500" },
  { label: "Sent", icon: Send, color: "text-sky-500" },
  { label: "Archive", icon: Archive, color: "text-violet-500" },
  { label: "Spam", icon: ShieldAlert, color: "text-amber-500", active: true },
  { label: "Trash", icon: Trash2, color: "text-rose-500" },
  { label: "Drafts", icon: FilePenLine, color: "text-pink-500" },
  { label: "Recovered Messages", icon: Folder, color: "text-emerald-500" },
  { label: "Snoozed", icon: Clock, color: "text-emerald-500" },
];

const GROUPS = [
  {
    label: "Yesterday",
    count: 1,
    rows: [
      {
        sender: "Promo Alerts",
        initials: "PA",
        bg: "bg-[#983fd2] text-white",
        subject: "50% off annual cloud storage bundle",
        snippet: "Limited-time promotional discount expiring tonight...",
        time: "21:55",
      },
    ],
  },
  {
    label: "Last week",
    count: 1,
    rows: [
      {
        sender: "Newsletter Digest",
        initials: "ND",
        bg: "bg-[#dea27c] text-[#1f130c]",
        subject: "Weekly SaaS roundup & growth notes",
        snippet: "See what shipped across developer tooling this week...",
        time: "Dec 19",
      },
    ],
  },
  {
    label: "This month",
    count: 2,
    rows: [
      {
        sender: "Marketing Bot",
        initials: "MB",
        bg: "bg-[#d74218] text-white",
        subject: "Boost outbound reach in 3 steps",
        snippet: "Automated cold sequence offer flagged by filter...",
        time: "Dec 6",
        tag: "Marketing",
      },
      {
        sender: "Unknown Sender",
        initials: "US",
        bg: "bg-[#3d9c87] text-white",
        subject: "Unverified security notice",
        snippet: "SPF check failed — isolated from your primary inbox.",
        time: "Dec 2",
      },
    ],
  },
];

export function SlideMailSpam() {
  const [emptied, setEmptied] = useState(false);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[205px_285px_1fr]">
      {/* Sidebar */}
      <aside className="hidden min-h-0 flex-col border-r border-[#e5e7eb] bg-[#f8f9fa] md:flex dark:border-[#3a3b3c] dark:bg-[#18191a]">
        <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
          <button
            type="button"
            className="mb-2.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#096de3] text-[12px] font-medium text-white"
          >
            <PenSquare className="h-3.5 w-3.5" />
            <span>New email</span>
          </button>

          <div className="mb-3 flex h-7 items-center gap-1.5 rounded-md border border-[#e5e7eb] bg-white px-2 text-[11px] text-[#6b7280] dark:border-[#3a3b3c] dark:bg-[#232425] dark:text-[#8d9098]">
            <Search className="h-3 w-3" />
            <span className="truncate">Find folder or label</span>
          </div>

          <div className="mb-1.5 flex items-center gap-1.5 px-1">
            <ChevronDown className="h-3 w-3 text-[#6b7280]" />
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#096de3] text-[9px] font-semibold text-white">
              A
            </span>
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-[#111827] dark:text-white">
                alex@flectar.com
              </div>
            </div>
          </div>

          <div className="space-y-0.5 pl-1">
            {FOLDERS.map((f) => (
              <div
                key={f.label}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1 text-[11.5px]",
                  f.active
                    ? "bg-[#e8f1fd] font-medium text-[#096de3] dark:bg-[#283443] dark:text-white"
                    : "text-[#374151] dark:text-[#c7c9cf]"
                )}
              >
                <f.icon className={cn("h-3.5 w-3.5 shrink-0", f.color)} />
                <span className="truncate">{f.label}</span>
              </div>
            ))}
            <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-[#6b7280] dark:text-[#9ca0a8]">
              <FolderPlus className="h-3.5 w-3.5" />
              <span>New folder</span>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] text-[#6b7280] dark:text-[#9ca0a8]">
              <ChevronRight className="h-3 w-3" />
              <Tag className="h-3 w-3 text-[#4a86e8]" />
              <span>Categories</span>
            </div>
          </div>

          <div className="mt-3 border-t border-[#e5e7eb] pt-2.5 dark:border-[#2c2d2e]">
            <div className="mb-1.5 flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:text-[#7c7e84]">
              <span>Shared mailbox</span>
              <Users className="h-3 w-3" />
            </div>
            <div className="flex items-center gap-1.5 px-1 py-1">
              <ChevronRight className="h-3 w-3 text-[#6b7280]" />
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ea580c] text-[9px] font-semibold text-white">
                S
              </span>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-medium text-[#111827] dark:text-[#e9eaec]">
                  support@flectar.com
                </div>
                <div className="truncate text-[9.5px] text-[#6b7280] dark:text-[#8d9098]">
                  Support Desk
                </div>
              </div>
            </div>
          </div>
        </div>
        <SidebarFooter />
      </aside>

      {/* Date-Grouped Spam List */}
      <div className="flex min-h-0 flex-col border-r border-[#e5e7eb] bg-white dark:border-[#3a3b3c] dark:bg-[#18191a]">
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-[#e5e7eb] px-2.5 dark:border-[#2c2d2e]">
          <PanelLeftClose className="h-3.5 w-3.5 text-[#6b7280] dark:text-[#9ca0a8]" />
          <div className="flex h-7 flex-1 items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-[#f3f4f6] px-2.5 text-[11px] text-[#6b7280] dark:border-[#3a3b3c] dark:bg-[#232425] dark:text-[#8d9098]">
            <Search className="h-3 w-3" />
            <span className="flex-1 truncate">Search mail</span>
            <SlidersHorizontal className="h-3 w-3" />
          </div>
          <RefreshCw
            onClick={() => setEmptied(false)}
            className="h-3.5 w-3.5 cursor-pointer text-[#6b7280] hover:text-[#111827] dark:text-[#9ca0a8] dark:hover:text-white"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {emptied ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center text-xs text-[#6b7280] dark:text-[#8d9098]">
              Spam folder is clean. Click refresh to restore demo items.
            </div>
          ) : (
            GROUPS.map((g) => (
              <div key={g.label}>
                <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-[#f8f9fa] px-3 py-1.5 text-[11px] font-semibold text-[#374151] dark:border-[#2c2d2e] dark:bg-[#1d1e20] dark:text-[#d5d7dc]">
                  <span className="flex items-center gap-1">
                    <ChevronDown className="h-3 w-3" />
                    {g.label}
                  </span>
                  <span className="font-normal text-[#6b7280] dark:text-[#8d9098]">
                    {g.count}
                  </span>
                </div>

                {g.rows.map((row) => (
                  <div
                    key={row.subject}
                    className="relative flex items-start gap-2.5 border-b border-[#f1f2f4] py-2.5 pl-3.5 pr-3 dark:border-[#2c2d2e]"
                  >
                    <span className="absolute inset-y-0 left-0 w-[3px] bg-[#8b5cf6]" />
                    <span
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                        row.bg
                      )}
                    >
                      {row.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12px] font-semibold text-[#111827] dark:text-white">
                          {row.sender}
                        </span>
                        <span className="shrink-0 text-[10px] text-[#6b7280] dark:text-[#8d9098]">
                          {row.time}
                        </span>
                      </div>
                      <div className="truncate text-[11.5px] font-medium text-[#1f2937] dark:text-[#e2e4e9]">
                        {row.subject}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 truncate text-[10.5px] text-[#6b7280] dark:text-[#8d9098]">
                        {row.tag && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#fbe9ed] px-1.5 py-px text-[9px] font-medium text-[#be123c] dark:bg-[#302226] dark:text-[#f472b6]">
                            <Folder className="h-2.5 w-2.5" />
                            {row.tag}
                          </span>
                        )}
                        <span className="truncate">{row.snippet}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Empty Spam State Pane */}
      <div className="hidden flex-col items-center justify-center bg-[#f4f5f7] px-6 text-center md:flex dark:bg-[#18191a]">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#e8f1fd] text-[#096de3] dark:bg-[#283443] dark:text-[#66a2e8]">
          <ShieldAlert className="h-7 w-7" strokeWidth={1.6} />
        </div>
        <h3 className="mt-4 text-[16px] font-semibold text-[#111827] dark:text-white">
          No message selected
        </h3>
        <p className="mt-1 text-[12px] text-[#6b7280] dark:text-[#9ca0a8]">
          Choose an email to read it here.
        </p>
        <button
          type="button"
          onClick={() => setEmptied(true)}
          className="mt-5 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#bc3832] px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-[#a62e29]"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>Empty Spam...</span>
        </button>
      </div>
    </div>
  );
}
