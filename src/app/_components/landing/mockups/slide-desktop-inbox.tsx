"use client";

import { useState } from "react";
import {
  Archive,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FilePenLine,
  FileText,
  FolderInput,
  Forward,
  Inbox,
  Mail,
  Maximize2,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  Paperclip,
  PenSquare,
  Plus,
  RefreshCw,
  Reply,
  ReplyAll,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  Tag,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarFooter } from "./desktop-shell";

interface MailRow {
  id: string;
  sender: string;
  email: string;
  initials: string;
  avatarBg: string;
  subject: string;
  time: string;
  account: string;
  unread?: boolean;
  replied?: boolean;
  hasAttachment?: boolean;
  attachment?: string;
  tags?: Array<{ label: string; tone: "blue" | "rose" }>;
  preview?: string;
}

const ROWS: MailRow[] = [
  {
    id: "m1",
    sender: "Maya Chen",
    email: "maya@northwind.example",
    initials: "MC",
    avatarBg: "bg-[#9333ea] text-white",
    subject: "Launch plan for the spring release",
    time: "9:41 AM",
    account: "AirSend",
    unread: true,
    replied: true,
    tags: [
      { label: "Reports", tone: "blue" },
      { label: "Marketing", tone: "rose" },
    ],
  },
  {
    id: "m2",
    sender: "Diego Ruiz",
    email: "diego@northwind.example",
    initials: "DR",
    avatarBg: "bg-[#dc2626] text-white",
    subject: "Release checklist is ready",
    time: "8:16 AM",
    account: "AirSend Support",
    unread: true,
    preview: "Everything is green except t...",
  },
  {
    id: "m3",
    sender: "Priya Shah",
    email: "priya@northwind.example",
    initials: "PS",
    avatarBg: "bg-[#db2777] text-white",
    subject: "Design review moved to Thursday",
    time: "7:02 AM",
    account: "AirSend",
    preview: "Same room, 10:00. I added t...",
  },
  {
    id: "m4",
    sender: "Jordan Lee",
    email: "jordan@northwind.example",
    initials: "JL",
    avatarBg: "bg-[#ea580c] text-white",
    subject: "Customer feedback, week 36",
    time: "Sep 7",
    account: "AirSend",
    unread: true,
    preview: "Calendar sharing is the mos...",
  },
  {
    id: "m5",
    sender: "Samira Patel",
    email: "samira@northwind.example",
    initials: "SP",
    avatarBg: "bg-[#4f46e5] text-white",
    subject: "Contract for signature",
    time: "Sep 6",
    account: "AirSend Support",
    hasAttachment: true,
    attachment: "Contract.pdf",
    preview: "The updat...",
  },
  {
    id: "m6",
    sender: "Noah Kim",
    email: "noah@northwind.example",
    initials: "NK",
    avatarBg: "bg-[#059669] text-white",
    subject: "Notes from the workspace sync",
    time: "Sep 4",
    account: "AirSend",
    preview: "Decisions and action items f...",
  },
  {
    id: "m7",
    sender: "Elena Rossi",
    email: "elena@northwind.example",
    initials: "ER",
    avatarBg: "bg-[#0d9488] text-white",
    subject: "Brand photos for the website",
    time: "Sep 3",
    account: "AirSend",
    preview: "The final selection is in the s...",
  },
];

const UNIFIED_FOLDERS = [
  { label: "Inbox", icon: Inbox, badge: "14", active: true, color: "text-[#1d7bf2] dark:text-[#60a5fa]" },
  { label: "Starred", icon: Star, badge: "7", color: "text-[#facc15]" },
  { label: "Snoozed", icon: Clock, color: "text-[#14b8a6]" },
  { label: "Sent", icon: Send, color: "text-[#38bdf8]" },
  { label: "Scheduled", icon: Clock, color: "text-[#818cf8]" },
  { label: "Archive", icon: Archive, color: "text-[#a855f7]" },
  { label: "Spam", icon: ShieldAlert, badge: "2", color: "text-[#f59e0b]" },
  { label: "Trash", icon: Trash2, color: "text-[#ef4444]" },
  { label: "Drafts", icon: FilePenLine, badge: "3", color: "text-[#d946ef]" },
];

const MILESTONES = [
  { date: "Sep 9", label: "Design freeze", owner: "Priya", border: "border-l-[#7c3aed]" },
  { date: "Sep 14", label: "Beta for 48 customers", owner: "Diego", border: "border-l-[#3b82f6]" },
  { date: "Sep 21", label: "Release notes and pictures", owner: "Jordan", border: "border-l-[#f97316]" },
  { date: "Sep 28", label: "Launch", owner: "Everyone", border: "border-l-[#10b981]" },
];

export function SlideDesktopInbox() {
  const [selectedId, setSelectedId] = useState("m1");
  const selected = ROWS.find((r) => r.id === selectedId) ?? ROWS[0];

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[205px_250px_1fr] lg:grid-cols-[210px_285px_1fr]">
      {/* Left Sidebar (matching mail-dark.png) */}
      <aside className="hidden min-h-0 flex-col border-r border-[#e5e7eb] bg-[#f8f9fa] md:flex dark:border-[#2b2c30] dark:bg-[#1a1b1e]">
        <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
          <button
            type="button"
            className="mb-2.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#1d7bf2] text-[12px] font-medium text-white hover:bg-[#176ad4]"
          >
            <PenSquare className="h-3.5 w-3.5" />
            <span>New email</span>
          </button>

          <div className="mb-3 flex h-7 items-center gap-1.5 rounded-md border border-[#e5e7eb] bg-white px-2 text-[11px] text-[#6b7280] dark:border-[#34363c] dark:bg-[#232428] dark:text-[#8d9098]">
            <Search className="h-3 w-3 shrink-0" />
            <span className="truncate">Find folder or label</span>
          </div>

          <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:text-[#7c7e84]">
            All accounts
          </p>

          <div className="space-y-0.5">
            {UNIFIED_FOLDERS.map((f) => (
              <div
                key={f.label}
                className={cn(
                  "flex items-center justify-between rounded-md px-2 py-1 text-[11.5px]",
                  f.active
                    ? "bg-[#e8f1fd] font-medium text-[#1d7bf2] dark:bg-[#1b2e46] dark:text-white"
                    : "text-[#374151] dark:text-[#c7c9cf]"
                )}
              >
                <span className="flex items-center gap-2">
                  <f.icon className={cn("h-3.5 w-3.5", f.color)} />
                  <span>{f.label}</span>
                </span>
                {f.badge && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-px text-[10px] font-medium",
                      f.active
                        ? "bg-[#1d7bf2] text-white dark:bg-[#1e3a5f] dark:text-[#93c5fd]"
                        : "bg-[#e5e7eb] text-[#374151] dark:bg-[#38393a] dark:text-[#c7c9cf]"
                    )}
                  >
                    {f.badge}
                  </span>
                )}
              </div>
            ))}
            <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-[#6b7280] dark:text-[#9ca0a8]">
              <Tag className="h-3 w-3 text-[#3b82f6]" />
              <span>Categories</span>
            </div>
            <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-[#6b7280] dark:text-[#9ca0a8]">
              <Tag className="h-3 w-3 text-[#10b981]" />
              <span>Labels</span>
            </div>
          </div>

          <div className="mt-3 border-t border-[#e5e7eb] pt-2.5 dark:border-[#2b2c30]">
            <div className="mb-1.5 flex items-center justify-between px-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:text-[#7c7e84]">
              <span>Accounts</span>
              <Plus className="h-3 w-3" />
            </div>
            <div className="flex items-center gap-2 rounded-md px-1.5 py-1">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#10b981] text-[9px] font-semibold text-white">
                AS
              </span>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-medium text-[#111827] dark:text-white">
                  AirSend
                </div>
                <div className="truncate text-[10px] text-[#6b7280] dark:text-[#8d9098]">
                  alex@airsend.in
                </div>
              </div>
            </div>
            <div className="mt-0.5 space-y-0.5 pl-4 text-[11px] text-[#4b5563] dark:text-[#b4b6bd]">
              <div className="flex items-center justify-between px-2 py-0.5">
                <span>Inbox</span>
                <span className="rounded-full bg-[#e5e7eb] px-1.5 text-[9.5px] dark:bg-[#38393a]">
                  10
                </span>
              </div>
              <div className="flex items-center justify-between px-2 py-0.5">
                <span>Starred</span>
                <span className="rounded-full bg-[#e5e7eb] px-1.5 text-[9.5px] dark:bg-[#38393a]">
                  4
                </span>
              </div>
            </div>
          </div>
        </div>
        <SidebarFooter />
      </aside>

      {/* Message List */}
      <div className="flex min-h-0 flex-col border-r border-[#e5e7eb] bg-white dark:border-[#2b2c30] dark:bg-[#1b1c1f]">
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-[#e5e7eb] px-2.5 dark:border-[#2a2c30]">
          <PanelLeftClose className="h-3.5 w-3.5 shrink-0 text-[#6b7280] dark:text-[#9ca0a8]" />
          <div className="flex h-7 flex-1 items-center gap-1.5 rounded-full border border-[#d1d5db] bg-[#f3f4f6] px-2.5 text-[11px] text-[#6b7280] dark:border-[#34363c] dark:bg-[#242529] dark:text-[#8d9098]">
            <Search className="h-3 w-3 shrink-0" />
            <span className="flex-1 truncate">Search mail</span>
            <SlidersHorizontal className="h-3 w-3 shrink-0" />
          </div>
          <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#6b7280] dark:text-[#9ca0a8]" />
        </div>

        <div className="min-h-0 flex-1 divide-y divide-[#f1f2f4] overflow-y-auto p-1 dark:divide-[#2a2c30]">
          {ROWS.map((row) => {
            const isSelected = row.id === selected.id;
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => setSelectedId(row.id)}
                className={cn(
                  "flex w-full items-start gap-2 rounded-lg px-2 py-2.5 text-left transition-colors",
                  isSelected
                    ? "bg-[#f1f5f9] dark:bg-[#2b2d31]"
                    : "hover:bg-[#f8f9fa] dark:hover:bg-[#222327]"
                )}
              >
                <div className="mt-1 flex shrink-0 items-center gap-1.5">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      row.unread ? "bg-[#4f9cf9]" : "bg-transparent"
                    )}
                  />
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full text-[9.5px] font-semibold",
                      row.avatarBg
                    )}
                  >
                    {row.initials}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11.5px] font-semibold text-[#111827] dark:text-white">
                      {row.sender}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-[10px] text-[#6b7280] dark:text-[#8d9098]">
                      {row.replied && <Reply className="h-2.5 w-2.5" />}
                      {row.hasAttachment && <Paperclip className="h-2.5 w-2.5" />}
                      <span>{row.time}</span>
                    </span>
                  </div>
                  <div className="truncate text-[11px] font-medium text-[#1f2937] dark:text-[#e2e4e9]">
                    {row.subject}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-1.5">
                    <div className="flex min-w-0 items-center gap-1 truncate">
                      {row.tags?.map((t) => (
                        <span
                          key={t.label}
                          className={cn(
                            "rounded px-1.5 py-px text-[9px] font-medium",
                            t.tone === "blue"
                              ? "bg-[#dbeafe] text-[#1d4ed8] dark:bg-[#1e334f] dark:text-[#60a5fa]"
                              : "bg-[#fce7f3] text-[#be123c] dark:bg-[#4a2230] dark:text-[#f472b6]"
                          )}
                        >
                          {t.label}
                        </span>
                      ))}
                      {row.attachment && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded border border-rose-500/25 bg-rose-500/10 px-1.5 py-px text-[9px] font-medium text-rose-700 dark:bg-[#26272b] dark:text-rose-300">
                          <FileText className="h-2.5 w-2.5 text-rose-500" />
                          {row.attachment}
                        </span>
                      )}
                      {row.preview && (
                        <span className="truncate text-[10px] text-[#6b7280] dark:text-[#8d9098]">
                          {row.preview}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 truncate text-[9px] text-[#9ca3af] dark:text-[#7c7e84]">
                      {row.account}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Reading Pane with Vibrant Spring Release Email */}
      <div className="hidden min-h-0 flex-col bg-[#f4f5f7] md:flex dark:bg-[#161719]">
        {/* Action Toolbar */}
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#e5e7eb] bg-[#f8f9fa] px-3 dark:border-[#2a2c30] dark:bg-[#1a1b1e]">
          <div className="flex items-center gap-2 text-[#6b7280] dark:text-[#9ca0a8]">
            <X className="h-3.5 w-3.5" />
            <ChevronLeft className="h-3.5 w-3.5" />
            <ChevronRight className="h-3.5 w-3.5" />
          </div>
          <div className="flex items-center gap-2.5 text-[#6b7280] dark:text-[#a6a8ae]">
            <Reply className="h-3.5 w-3.5" />
            <ReplyAll className="h-3.5 w-3.5" />
            <Forward className="h-3.5 w-3.5" />
            <Archive className="h-3.5 w-3.5" />
            <Star className="h-3.5 w-3.5 fill-[#facc15] text-[#facc15]" />
            <Mail className="h-3.5 w-3.5 text-[#3b82f6]" />
            <ShieldAlert className="h-3.5 w-3.5" />
            <Trash2 className="h-3.5 w-3.5" />
            <FolderInput className="h-3.5 w-3.5 text-[#22c55e]" />
            <MoreHorizontal className="h-3.5 w-3.5" />
          </div>
        </div>

        {/* Email Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h3 className="text-[17px] font-semibold tracking-[-0.02em] text-[#111827] dark:text-white">
              {selected.subject}
            </h3>
            {selected.tags?.map((t) => (
              <span
                key={t.label}
                className={cn(
                  "rounded-md px-2 py-0.5 text-[10px] font-medium",
                  t.tone === "blue"
                    ? "bg-[#dbeafe] text-[#1d4ed8] dark:bg-[#1e334f] dark:text-[#60a5fa]"
                    : "bg-[#fce7f3] text-[#be123c] dark:bg-[#4a2230] dark:text-[#f472b6]"
                )}
              >
                {t.label}
              </span>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-[#e5e7eb] bg-white dark:border-[#2e3036] dark:bg-[#1f2024]">
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                    selected.avatarBg
                  )}
                >
                  {selected.initials}
                </span>
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[#111827] dark:text-white">
                    {selected.sender}
                  </div>
                  <div className="flex items-center gap-1 truncate text-[10.5px] text-[#6b7280] dark:text-[#9ca0a8]">
                    <span>{selected.email}</span>
                    <span>· to alex@airsend.in</span>
                    <ChevronDown className="h-3 w-3" />
                  </div>
                </div>
              </div>
              <span className="shrink-0 text-[10.5px] text-[#6b7280] dark:text-[#9ca0a8]">
                {selected.time}
              </span>
            </div>

            {/* Embedded HTML Viewer Toolbar */}
            <div className="flex items-center justify-between border-y border-[#e5e7eb] bg-[#f8f9fa] px-3 py-1.5 text-[10px] text-[#6b7280] dark:border-[#2e3036] dark:bg-[#18191c] dark:text-[#9ca0a8]">
              <div className="flex items-center gap-2">
                <ZoomOut className="h-3 w-3" />
                <RotateCcw className="h-3 w-3" />
                <span className="rounded border border-[#d1d5db] bg-white px-1.5 py-px font-mono text-[9.5px] text-[#111827] dark:border-[#3a3c42] dark:bg-[#232428] dark:text-[#e9eaec]">
                  100%
                </span>
                <ZoomIn className="h-3 w-3" />
                <Maximize2 className="h-3 w-3" />
              </div>
              <div className="flex items-center gap-2.5">
                <Search className="h-3 w-3" />
                <Moon className="h-3 w-3" />
                <BookOpen className="h-3 w-3" />
              </div>
            </div>

            {/* Rich HTML Body matching mail-dark.png */}
            <div className="space-y-3 p-4 text-[12px] text-[#374151] dark:text-[#d5d7dc]">
              <p>
                Hi Alex,
                <br />
                Here is the plan we agreed on. The dates are final from today.
              </p>

              {/* Vibrant Gradient Hero Banner */}
              <div className="rounded-xl bg-gradient-to-r from-[#2563eb] via-[#5b4ce6] to-[#7c3aed] p-4 text-white">
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/80">
                  Spring release
                </p>
                <h4 className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
                  Launch day is September 28
                </h4>
                <p className="mt-0.5 text-[11px] text-white/85">
                  Four steps, one team, no surprises.
                </p>
              </div>

              {/* 4 Color-Coded Milestone Cards */}
              <div className="space-y-1.5">
                {MILESTONES.map((m) => (
                  <div
                    key={m.date}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border border-[#e5e7eb] border-l-4 bg-[#f8f9fa] px-3 py-2 text-[11.5px] dark:border-[#2e3036] dark:bg-[#1e2024]",
                      m.border
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-12 shrink-0 font-medium text-[#6b7280] dark:text-[#9ca0a8]">
                        {m.date}
                      </span>
                      <span className="font-semibold text-[#111827] dark:text-white">
                        {m.label}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#6b7280] dark:text-[#9ca0a8]">
                      {m.owner}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
