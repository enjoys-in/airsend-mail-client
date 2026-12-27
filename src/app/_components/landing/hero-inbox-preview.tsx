"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Archive,
  Calendar,
  CheckCircle2,
  CheckSquare,
  FileText,
  Inbox,
  Lock,
  MessagesSquare,
  PenSquare,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  AlertOctagon,
  Video,
  Reply,
  Paperclip,
} from "lucide-react";
import { cn } from "@/lib/utils";

type FolderId = "inbox" | "sent" | "drafts" | "spam" | "trash";

interface PreviewEmail {
  id: string;
  folder: FolderId;
  sender: string;
  address: string;
  initials: string;
  avatarBg: string;
  subject: string;
  snippet: string;
  body: string[];
  time: string;
  unread?: boolean;
  starred?: boolean;
  badge?: string;
  attachment?: string;
}

const FOLDERS: Array<{
  id: FolderId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
}> = [
  { id: "inbox", label: "Inbox", icon: Inbox, count: 3 },
  { id: "sent", label: "Sent", icon: Send },
  { id: "drafts", label: "Drafts", icon: FileText, count: 1 },
  { id: "spam", label: "Spam", icon: AlertOctagon },
  { id: "trash", label: "Trash", icon: Trash2 },
];

const SAMPLE_EMAILS: PreviewEmail[] = [
  {
    id: "m1",
    folder: "inbox",
    sender: "Airsend Security",
    address: "security@airsend.in",
    initials: "AS",
    avatarBg: "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300",
    subject: "Custom domain DNS records verified",
    snippet: "MX, SPF, DKIM and DMARC checks passed for yourdomain.com.",
    body: [
      "Hi team,",
      "All DNS checks for yourdomain.com passed successfully. Outbound messages are now cryptographically signed with DKIM and aligned under your DMARC policy.",
      "You can review delivery logs, active aliases, and session activity anytime from h-panel.",
    ],
    time: "9:42 AM",
    unread: true,
    starred: true,
    badge: "DKIM · SPF",
  },
  {
    id: "m2",
    folder: "inbox",
    sender: "Product Ops",
    address: "ops@yourdomain.com",
    initials: "PO",
    avatarBg: "bg-indigo-600/15 text-indigo-700 dark:text-indigo-300",
    subject: "Weekly campaign deliverability summary",
    snippet: "99.4% inbox placement across 4,820 verified recipients.",
    body: [
      "Here is this week's campaign snapshot:",
      "• Verified addresses: 4,820 (0.3% bounce rate removed automatically)",
      "• Open engagement peaked Tuesday morning between 9:00–11:00 AM.",
      "Full CSV analytics and ISP breakdown are attached below.",
    ],
    time: "8:15 AM",
    unread: true,
    attachment: "deliverability-week-14.pdf",
  },
  {
    id: "m3",
    folder: "inbox",
    sender: "Calendar RSVP",
    address: "calendar@airsend.in",
    initials: "CR",
    avatarBg: "bg-rose-600/15 text-rose-700 dark:text-rose-300",
    subject: "Design sync · Today at 3:00 PM",
    snippet: "CalDAV invite with Airsend Meet room link attached.",
    body: [
      "You've been invited to Design sync (Today, 3:00 PM – 3:30 PM).",
      "Join directly in Airsend Meet or respond from your inbox using the one-click RSVP controls synced over CalDAV.",
    ],
    time: "Yesterday",
    unread: true,
  },
  {
    id: "m4",
    folder: "sent",
    sender: "To: partners@acme.dev",
    address: "hello@yourdomain.com",
    initials: "AC",
    avatarBg: "bg-amber-600/15 text-amber-700 dark:text-amber-300",
    subject: "Re: Shared mailbox onboarding guide",
    snippet: "Shared folder permissions and SMTP relay credentials are live.",
    body: [
      "Everything is configured for the support@yourdomain.com shared mailbox.",
      "Your team can reply directly from webmail, Outlook, or Apple Mail via IMAP/SMTP auto-configuration.",
    ],
    time: "Mon",
  },
  {
    id: "m5",
    folder: "drafts",
    sender: "Draft",
    address: "newsletter@yourdomain.com",
    initials: "DR",
    avatarBg: "bg-neutral-500/15 text-neutral-700 dark:text-neutral-300",
    subject: "Release notes — Q2 workspace updates",
    snippet: "Highlighting Tasks Kanban improvements, Files sharing, and Meet.",
    body: [
      "Draft ready for final review before scheduling via Campaigns.",
      "Includes link previews for Cloud Files, Calendar MCP connectors, and disposable testing aliases.",
    ],
    time: "Saved",
  },
];

export function HeroInboxPreview() {
  const [activeFolder, setActiveFolder] = useState<FolderId>("inbox");
  const [selectedId, setSelectedId] = useState<string>("m1");
  const [query, setQuery] = useState("");
  const [replyOpen, setReplyOpen] = useState(false);

  const visibleEmails = useMemo(() => {
    const inFolder = SAMPLE_EMAILS.filter((m) => m.folder === activeFolder);
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return inFolder;
    return inFolder.filter(
      (m) =>
        m.subject.toLowerCase().includes(trimmed) ||
        m.sender.toLowerCase().includes(trimmed) ||
        m.snippet.toLowerCase().includes(trimmed)
    );
  }, [activeFolder, query]);

  const activeEmail =
    visibleEmails.find((m) => m.id === selectedId) ?? visibleEmails[0] ?? null;

  return (
    <div className="relative mx-auto w-full max-w-[1060px]">
      {/* Upstream-style floating annotation pills on desktop */}
      <motion.div
        initial={{ opacity: 0, x: -16, y: 8 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.55, delay: 0.35, ease: "easeOut" }}
        className="pointer-events-none absolute -left-6 top-20 z-20 hidden xl:flex items-center gap-2.5 rounded-2xl border border-black/[0.08] bg-white/95 px-3.5 py-2.5 text-left shadow-[0_14px_34px_-14px_rgba(15,15,16,0.18)] backdrop-blur-md dark:border-white/[0.12] dark:bg-[#17171f]/95 dark:shadow-[0_16px_38px_-14px_rgba(0,0,0,0.85)]"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
          <ShieldCheck className="h-3.5 w-3.5" />
        </span>
        <div>
          <div className="text-[11px] font-semibold text-[#0f0f10] dark:text-white">
            Custom domains
          </div>
          <div className="text-[10px] font-normal text-[#827e85] dark:text-[#9c9aa2]">
            SPF · DKIM · DMARC verified
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: 16, y: -8 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.55, delay: 0.45, ease: "easeOut" }}
        className="pointer-events-none absolute -right-5 bottom-16 z-20 hidden xl:flex items-center gap-2.5 rounded-2xl border border-black/[0.08] bg-white/95 px-3.5 py-2.5 text-left shadow-[0_14px_34px_-14px_rgba(15,15,16,0.18)] backdrop-blur-md dark:border-white/[0.12] dark:bg-[#17171f]/95 dark:shadow-[0_16px_38px_-14px_rgba(0,0,0,0.85)]"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6d55c7]/12 text-[#6d55c7] dark:bg-[#9580ff]/15 dark:text-[#b2a1ff]">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
        <div>
          <div className="text-[11px] font-semibold text-[#0f0f10] dark:text-white">
            Disposable mailboxes
          </div>
          <div className="text-[10px] font-normal text-[#827e85] dark:text-[#9c9aa2]">
            Instant auto-expiring aliases
          </div>
        </div>
      </motion.div>

      {/* Main Window Shell */}
      <div className="ld-shadow-elevated relative overflow-hidden rounded-2xl border border-black/[0.09] bg-white dark:border-white/[0.11] dark:bg-[#111116]">
        {/* Top Chrome Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.07] bg-[#f8f7f8] px-4 py-2.5 dark:border-white/[0.07] dark:bg-[#16161d]">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-black/15 dark:bg-white/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-black/15 dark:bg-white/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-black/15 dark:bg-white/15" />
            </div>
            <div className="hidden sm:flex items-center gap-1.5 rounded-md border border-black/[0.07] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.08] dark:bg-[#101015] dark:text-[#a2a0a6]">
              <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              <span>mail.airsend.in</span>
            </div>
          </div>

          <div className="relative flex-1 max-w-xs min-w-[160px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#827e85]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search inbox..."
              aria-label="Search preview inbox"
              className="h-7 w-full rounded-lg border border-black/[0.08] bg-white pl-8 pr-3 text-[11px] font-normal text-[#0f0f10] outline-none transition-colors placeholder:text-[#827e85] focus:border-black/25 dark:border-white/[0.08] dark:bg-[#0d0d12] dark:text-[#f5f4f6] dark:focus:border-white/25"
            />
          </div>

          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-600/20 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/12 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>TLS encrypted</span>
          </div>
        </div>

        {/* 4-Pane Workspace Grid */}
        <div className="grid min-h-[410px] grid-cols-1 md:grid-cols-[188px_270px_1fr] lg:grid-cols-[192px_280px_1fr_44px]">
          {/* Left Folder Sidebar */}
          <aside className="hidden md:flex flex-col justify-between border-r border-black/[0.07] bg-[#fafafa] p-3 text-left dark:border-white/[0.07] dark:bg-[#0e0e13]">
            <div>
              <div className="mb-3 flex items-center justify-between px-1.5">
                <div className="min-w-0">
                  <div className="truncate text-[12px] font-semibold text-[#0f0f10] dark:text-white">
                    Airsend Mail
                  </div>
                  <div className="truncate text-[10px] font-normal text-[#827e85]">
                    team@yourdomain.com
                  </div>
                </div>
              </div>

              <div className="mb-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0f0f10] text-[12px] font-medium text-white dark:bg-[#f5f4f6] dark:text-[#0a0a0c]">
                <PenSquare className="h-3.5 w-3.5" />
                <span>Compose</span>
              </div>

              <div className="space-y-0.5">
                {FOLDERS.map(({ id, label, icon: Icon, count }) => {
                  const isActive = activeFolder === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setActiveFolder(id);
                        setReplyOpen(false);
                        const first = SAMPLE_EMAILS.find((m) => m.folder === id);
                        if (first) setSelectedId(first.id);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[12px] transition-colors",
                        isActive
                          ? "bg-black/[0.06] font-medium text-[#0f0f10] dark:bg-white/[0.09] dark:text-white"
                          : "font-normal text-[#5f5d60] hover:bg-black/[0.03] hover:text-[#0f0f10] dark:text-[#9c9aa2] dark:hover:bg-white/[0.04] dark:hover:text-white"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5 opacity-80" />
                        <span>{label}</span>
                      </span>
                      {count ? (
                        <span className="rounded-full bg-black/[0.07] px-1.5 py-px text-[10px] font-medium text-[#0f0f10] dark:bg-white/[0.12] dark:text-white">
                          {count}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-black/[0.06] bg-white p-2.5 dark:border-white/[0.07] dark:bg-[#14141b]">
              <div className="flex items-center justify-between text-[10px] text-[#5f5d60] dark:text-[#9c9aa2]">
                <span className="font-medium text-[#0f0f10] dark:text-white">
                  Storage
                </span>
                <span>1.8 / 30 GB</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                <div className="h-full w-[18%] rounded-full bg-[#e84c45] dark:bg-[#f0645e]" />
              </div>
            </div>
          </aside>

          {/* Message List */}
          <div className="flex flex-col border-b border-black/[0.07] text-left md:border-b-0 md:border-r dark:border-white/[0.07]">
            <div className="flex items-center justify-between border-b border-black/[0.06] px-3.5 py-2.5 dark:border-white/[0.06]">
              <div className="flex items-center gap-1.5">
                {FOLDERS.slice(0, 3).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setActiveFolder(f.id);
                      const first = SAMPLE_EMAILS.find((m) => m.folder === f.id);
                      if (first) setSelectedId(first.id);
                    }}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] transition-colors md:hidden",
                      activeFolder === f.id
                        ? "bg-black/[0.08] font-medium text-[#0f0f10] dark:bg-white/[0.12] dark:text-white"
                        : "text-[#5f5d60] dark:text-[#9c9aa2]"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
                <span className="hidden text-[12px] font-semibold capitalize text-[#0f0f10] md:inline dark:text-white">
                  {activeFolder}
                </span>
              </div>
              <span className="text-[10px] font-normal text-[#827e85]">
                {visibleEmails.length} {visibleEmails.length === 1 ? "thread" : "threads"}
              </span>
            </div>

            <div className="flex-1 divide-y divide-black/[0.05] dark:divide-white/[0.05]">
              {visibleEmails.length === 0 ? (
                <div className="flex h-48 flex-col items-center justify-center px-4 text-center">
                  <Archive className="mb-2 h-5 w-5 text-[#827e85]/70" />
                  <p className="text-[12px] font-medium text-[#5f5d60] dark:text-[#9c9aa2]">
                    No messages in {activeFolder}
                  </p>
                </div>
              ) : (
                visibleEmails.map((email) => {
                  const selected = activeEmail?.id === email.id;
                  return (
                    <button
                      key={email.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(email.id);
                        setReplyOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition-colors",
                        selected
                          ? "bg-[#f4f1f2] dark:bg-white/[0.06]"
                          : "hover:bg-black/[0.02] dark:hover:bg-white/[0.025]"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                          email.avatarBg
                        )}
                      >
                        {email.initials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "truncate text-[12px]",
                              email.unread
                                ? "font-semibold text-[#0f0f10] dark:text-white"
                                : "font-medium text-[#3d3a40] dark:text-[#d4d2d8]"
                            )}
                          >
                            {email.sender}
                          </span>
                          <span className="shrink-0 text-[10px] font-normal text-[#827e85]">
                            {email.time}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[12px] font-medium text-[#2c2a2f] dark:text-[#e2e0e6]">
                          {email.subject}
                        </div>
                        <div className="mt-0.5 line-clamp-1 text-[11px] font-normal text-[#727078] dark:text-[#8d8a93]">
                          {email.snippet}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Reading Pane */}
          <div className="flex flex-col justify-between bg-white p-5 text-left dark:bg-[#111116]">
            <AnimatePresence mode="wait">
              {activeEmail ? (
                <motion.div
                  key={activeEmail.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className="flex flex-1 flex-col"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-black/[0.06] pb-3.5 dark:border-white/[0.07]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#0f0f10] dark:text-white">
                          {activeEmail.subject}
                        </h3>
                        {activeEmail.badge && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/12 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            {activeEmail.badge}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#5f5d60] dark:text-[#9c9aa2]">
                        <span className="font-medium text-[#0f0f10] dark:text-[#e5e3ea]">
                          {activeEmail.sender}
                        </span>
                        <span className="text-[#827e85]">&lt;{activeEmail.address}&gt;</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 text-[#827e85]">
                      <span className="mr-1 text-[11px]">{activeEmail.time}</span>
                      <Star
                        className={cn(
                          "h-3.5 w-3.5",
                          activeEmail.starred && "fill-amber-400 text-amber-400"
                        )}
                      />
                    </div>
                  </div>

                  <div className="mt-4 space-y-3 text-[13px] font-normal leading-relaxed text-[#3d3a40] dark:text-[#c7c5cc]">
                    {activeEmail.body.map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                  </div>

                  {activeEmail.attachment && (
                    <div className="mt-4 inline-flex w-fit items-center gap-2 rounded-lg border border-black/[0.08] bg-[#fafafa] px-3 py-1.5 text-[11px] font-medium text-[#3d3a40] dark:border-white/[0.09] dark:bg-white/[0.04] dark:text-[#d4d2d8]">
                      <Paperclip className="h-3.5 w-3.5 text-[#827e85]" />
                      <span>{activeEmail.attachment}</span>
                    </div>
                  )}

                  <div className="mt-auto pt-5">
                    {replyOpen ? (
                      <div className="rounded-xl border border-black/[0.1] bg-[#fafafa] p-3 dark:border-white/[0.12] dark:bg-[#17171f]">
                        <div className="mb-1.5 text-[11px] font-medium text-[#5f5d60] dark:text-[#9c9aa2]">
                          Reply to {activeEmail.sender}
                        </div>
                        <p className="text-[12px] font-normal text-[#0f0f10] dark:text-[#e5e3ea]">
                          Sounds good — confirming delivery metrics now.
                          <span className="ld-cursor ml-0.5 inline-block h-3.5 w-[1.5px] translate-y-0.5 bg-[#e84c45] align-baseline dark:bg-[#f0645e]" />
                        </p>
                        <div className="mt-3 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setReplyOpen(false)}
                            className="rounded-full px-3 py-1 text-[11px] font-medium text-[#5f5d60] hover:bg-black/[0.05] dark:text-[#9c9aa2] dark:hover:bg-white/[0.06]"
                          >
                            Cancel
                          </button>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#0f0f10] px-3 py-1 text-[11px] font-medium text-white dark:bg-[#f5f4f6] dark:text-[#0a0a0c]">
                            <Send className="h-3 w-3" />
                            Send
                          </span>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReplyOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-[#fafafa] px-3.5 py-1.5 text-[12px] font-medium text-[#0f0f10] transition-colors hover:bg-[#f0eef0] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-[#f5f4f6] dark:hover:bg-white/[0.08]"
                      >
                        <Reply className="h-3.5 w-3.5" />
                        <span>Reply</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              ) : (
                <div className="flex flex-1 items-center justify-center text-[12px] text-[#827e85]">
                  Select a message to preview
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Right Slim Suite Rail */}
          <div className="hidden lg:flex flex-col items-center gap-3 border-l border-black/[0.07] bg-[#fafafa] py-3.5 text-[#727078] dark:border-white/[0.07] dark:bg-[#0e0e13] dark:text-[#8d8a93]">
            {[
              { icon: Calendar, label: "Calendar" },
              { icon: CheckSquare, label: "Tasks" },
              { icon: FileText, label: "Files" },
              { icon: MessagesSquare, label: "Workspace" },
              { icon: Video, label: "Meet" },
            ].map(({ icon: Icon, label }) => (
              <span
                key={label}
                title={label}
                className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors hover:bg-black/[0.05] hover:text-[#0f0f10] dark:hover:bg-white/[0.08] dark:hover:text-white"
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
