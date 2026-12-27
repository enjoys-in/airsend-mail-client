"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckSquare,
  FileText,
  Layers,
  Video,
  Bot,
  Calendar,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Folder,
  Mic,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SUITE_TABS = [
  {
    id: "tasks",
    title: "Tasks & Tickets",
    tag: "TICKETS",
    heading: "Agile ticket tracking & Kanban boards",
    desc: "Manage customer tickets, sprint backlogs, and bug fixes with customizable Kanban boards, priorities, and workflow states.",
    route: "/v2/tasks",
    icon: CheckSquare,
    accent: "text-emerald-700 dark:text-emerald-400",
    badgeClass:
      "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/25",
    bullets: [
      "Kanban boards with real-time ticket reordering",
      "Priority matrix: Urgent, High, Medium, Low",
      "Markdown descriptions, tags, and member assignment",
    ],
  },
  {
    id: "files",
    title: "Cloud Files",
    tag: "STORAGE",
    heading: "Upload, preview, and share assets",
    desc: "Upload files securely with fast multi-file queues, in-browser document previews, organized directory hierarchies, password-protected share links, and your own S3, Google Drive or Telegram storage.",
    route: "/v2/files",
    icon: FileText,
    accent: "text-amber-700 dark:text-amber-400",
    badgeClass:
      "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300 dark:border-amber-400/25",
    bullets: [
      "Drag-and-drop uploads with upload verification",
      "Instant preview for PDFs, images, docs, and audio",
      "Custom tags, folder trees, and storage limits",
    ],
  },
  {
    id: "workspace",
    title: "Workspace (Slack + Teams)",
    tag: "COLLAB",
    heading: "Channels, DMs, and voice lounges",
    desc: "The collaboration of Slack combined with the enterprise power of Microsoft Teams: public & private channels, direct messages, and presence.",
    route: "/v2/workspace",
    icon: Layers,
    accent: "text-indigo-700 dark:text-indigo-400",
    badgeClass:
      "bg-indigo-500/10 text-indigo-700 border-indigo-500/20 dark:text-indigo-300 dark:border-indigo-400/25",
    bullets: [
      "Team channels, direct messages, and threads",
      "Voice lounges for quick spontaneous syncs",
      "Rich formatting, emoji reactions, and live presence",
    ],
  },
  {
    id: "meet",
    title: "Airsend Meet",
    tag: "GOOGLE MEET",
    heading: "Google Meet-grade video conferencing",
    desc: "Instant meetings or scheduled video conferences with screen sharing, participant tile grid, green room preview, and interactive whiteboard.",
    route: "/v2/workspace/calls",
    icon: Video,
    accent: "text-rose-700 dark:text-rose-400",
    badgeClass:
      "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-300 dark:border-rose-400/25",
    bullets: [
      "Instant room generation with 10-character code",
      "Dynamic speaker grid, HD video, and screen sharing",
      "Built-in collaborative whiteboard and host controls",
    ],
  },
  {
    id: "meeting-bot",
    title: "Meeting Bot",
    tag: "AI ASSISTANT",
    heading: "Automated bot to attend & transcribe",
    desc: "Invite your AI Meeting Bot to attend scheduled calls, transcribe discussions live, capture key decisions, and compile action items automatically.",
    route: "/v2/workspace/calls",
    icon: Bot,
    accent: "text-violet-700 dark:text-violet-400",
    badgeClass:
      "bg-violet-500/10 text-violet-700 border-violet-500/20 dark:text-violet-300 dark:border-violet-400/25",
    bullets: [
      "1-click invite to any active or scheduled meeting",
      "Live transcription with accurate speaker labels",
      "Auto-generates meeting summary & action items",
    ],
  },
  {
    id: "calendar",
    title: "Calendar",
    tag: "CALDAV",
    heading: "Event scheduling & RSVP in inbox",
    desc: "Full CalDAV-backed calendar with timezone adjustments, event reminders, upcoming meetings list in mail, 1-click email RSVP buttons, and AI connectors for Claude & ChatGPT.",
    route: "/v2/calender",
    icon: Calendar,
    accent: "text-pink-700 dark:text-pink-400",
    badgeClass:
      "bg-pink-500/10 text-pink-700 border-pink-500/20 dark:text-pink-300 dark:border-pink-400/25",
    bullets: [
      "RSVP directly from emails without opening message",
      "Multi-timezone scheduling and repeating event rules",
      "Seamless integration with Airsend Meet & Google Meet",
    ],
  },
];

function SuiteMiniMock({ id }: { id: string }) {
  if (id === "tasks") {
    return (
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { col: "To Do", items: ["DNS check", "SMTP quota"] },
          { col: "Active", items: ["IMAP sync"] },
          { col: "Done", items: ["DKIM rotation", "Shared inbox"] },
        ].map((group) => (
          <div
            key={group.col}
            className="rounded-xl border border-black/[0.06] bg-[#fafafa] p-2.5 dark:border-white/[0.07] dark:bg-[#101016]"
          >
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#827e85]">
              {group.col}
            </div>
            <div className="space-y-1.5">
              {group.items.map((item) => (
                <div
                  key={item}
                  className="rounded-lg border border-black/[0.06] bg-white px-2 py-1.5 text-[11px] font-medium text-[#2c2a2f] dark:border-white/[0.07] dark:bg-[#181822] dark:text-[#e2e0e6]"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (id === "files") {
    return (
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {[
          { name: "Brand Assets", meta: "S3 Bucket" },
          { name: "Invoices", meta: "Google Drive" },
          { name: "Release Notes.pdf", meta: "Shared link" },
        ].map((file) => (
          <div
            key={file.name}
            className="flex items-center gap-2.5 rounded-xl border border-black/[0.06] bg-[#fafafa] p-3 dark:border-white/[0.07] dark:bg-[#101016]"
          >
            <Folder className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0">
              <div className="truncate text-[11px] font-medium text-[#0f0f10] dark:text-white">
                {file.name}
              </div>
              <div className="truncate text-[10px] text-[#827e85]">{file.meta}</div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (id === "workspace") {
    return (
      <div className="space-y-2 rounded-xl border border-black/[0.06] bg-[#fafafa] p-3 dark:border-white/[0.07] dark:bg-[#101016]">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#827e85]">
          #engineering
        </div>
        <div className="rounded-lg border border-black/[0.05] bg-white px-3 py-2 text-[11px] text-[#3d3a40] dark:border-white/[0.06] dark:bg-[#181822] dark:text-[#d4d2d8]">
          <span className="font-semibold text-[#0f0f10] dark:text-white">Riya</span>{" "}
          Shared the updated deliverability report in Files.
        </div>
        <div className="rounded-lg border border-black/[0.05] bg-white px-3 py-2 text-[11px] text-[#3d3a40] dark:border-white/[0.06] dark:bg-[#181822] dark:text-[#d4d2d8]">
          <span className="font-semibold text-[#0f0f10] dark:text-white">Arjun</span>{" "}
          Joining voice lounge in 2 min.
        </div>
      </div>
    );
  }

  if (id === "meet") {
    return (
      <div className="grid grid-cols-3 gap-2.5">
        {["AK", "RS", "MK"].map((init, i) => (
          <div
            key={init}
            className="flex h-20 flex-col items-center justify-center rounded-xl border border-black/[0.06] bg-[#fafafa] dark:border-white/[0.07] dark:bg-[#101016]"
          >
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-semibold",
                i === 0
                  ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                  : i === 1
                    ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              )}
            >
              {init}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (id === "meeting-bot") {
    return (
      <div className="space-y-2 rounded-xl border border-black/[0.06] bg-[#fafafa] p-3 dark:border-white/[0.07] dark:bg-[#101016]">
        <div className="flex items-center justify-between text-[10px] font-medium text-[#827e85]">
          <span className="inline-flex items-center gap-1.5 text-violet-700 dark:text-violet-400">
            <Mic className="h-3 w-3" /> Live transcript
          </span>
          <span>Action items captured</span>
        </div>
        <div className="rounded-lg border border-black/[0.05] bg-white px-3 py-2 text-[11px] text-[#3d3a40] dark:border-white/[0.06] dark:bg-[#181822] dark:text-[#d4d2d8]">
          &bull; Finalize custom domain DNS verification flow before Friday.
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.06] bg-[#fafafa] p-3 dark:border-white/[0.07] dark:bg-[#101016]">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-pink-500/12 text-pink-700 dark:text-pink-400">
          <Clock className="h-4 w-4" />
        </span>
        <div>
          <div className="text-[12px] font-medium text-[#0f0f10] dark:text-white">
            Product Roadmap Sync
          </div>
          <div className="text-[10px] text-[#827e85]">Thu · 10:30 AM · CalDAV</div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-[10px] font-medium">
        <span className="rounded-full bg-emerald-500/12 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">
          Accept
        </span>
        <span className="rounded-full border border-black/[0.08] px-2.5 py-1 text-[#5f5d60] dark:border-white/[0.1] dark:text-[#a2a0a6]">
          Maybe
        </span>
      </div>
    </div>
  );
}

const Features = () => {
  const [activeTab, setActiveTab] = useState<string>("tasks");
  const current = SUITE_TABS.find((t) => t.id === activeTab) || SUITE_TABS[0];

  return (
    <section className="relative border-b border-black/[0.06] bg-white dark:border-white/[0.06] dark:bg-[#0d0d11]">
      <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 md:py-28 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5 }}
          className="max-w-2xl"
        >
          <div className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.09] bg-[#f4f1f2] px-3 py-1 text-[11px] font-medium text-[#3d3a40] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#d4d2d8]">
            <Sparkles className="h-3.5 w-3.5 text-[#6d55c7] dark:text-[#9580ff]" />
            <span>Unified Suite Features</span>
          </div>
          <h2 className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#0f0f10] sm:text-5xl dark:text-[#f5f4f6]">
            Everything your team needs, under one roof
          </h2>
          <p className="mt-4 text-[15px] font-normal leading-relaxed text-[#5f5d60] sm:text-base dark:text-[#a2a0a6]">
            Tasks, Files, Workspace, Google Meet-grade calls, Meeting Bot, and Calendar are deeply integrated.
          </p>
        </motion.div>

        {/* Upstream Vertical Hairline Tabs + Framed Right Preview */}
        <div className="mt-12 grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Vertical List */}
          <div className="divide-y divide-black/[0.07] border-y border-black/[0.07] lg:col-span-4 dark:divide-white/[0.07] dark:border-white/[0.07]">
            {SUITE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "relative flex w-full items-center justify-between py-4 pl-3.5 pr-2 text-left transition-colors",
                    isActive
                      ? "text-[#0f0f10] dark:text-white"
                      : "text-[#727078] hover:text-[#0f0f10] dark:text-[#86838d] dark:hover:text-[#e2e0e6]"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="active-suite-indicator"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-[#0f0f10] dark:bg-white"
                    />
                  )}
                  <div className="flex min-w-0 items-center gap-3">
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        isActive ? tab.accent : "opacity-65"
                      )}
                      strokeWidth={1.75}
                    />
                    <div className="min-w-0">
                      <div
                        className={cn(
                          "truncate text-[14px]",
                          isActive ? "font-semibold" : "font-normal"
                        )}
                      >
                        {tab.title}
                      </div>
                      <div className="text-[10px] font-medium tracking-[0.06em] text-[#827e85] dark:text-[#78757f]">
                        {tab.tag}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Framed Preview Canvas */}
          <div className="lg:col-span-8">
            <div className="rounded-3xl border border-black/[0.07] bg-[#f4f1f2] p-5 sm:p-8 dark:border-white/[0.08] dark:bg-[#131319]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="ld-shadow-elevated rounded-2xl border border-black/[0.08] bg-white p-6 sm:p-7 dark:border-white/[0.1] dark:bg-[#181821]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]",
                        current.badgeClass
                      )}
                    >
                      {current.tag}
                    </span>
                    <span className="font-mono text-[11px] text-[#827e85]">
                      {current.route}
                    </span>
                  </div>

                  <h3 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-[#0f0f10] dark:text-white">
                    {current.heading}
                  </h3>
                  <p className="mt-2.5 text-[14px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                    {current.desc}
                  </p>

                  {/* Mini UI Preview */}
                  <div className="mt-5">
                    <SuiteMiniMock id={current.id} />
                  </div>

                  <ul className="mt-6 space-y-2 border-t border-black/[0.07] pt-5 dark:border-white/[0.08]">
                    {current.bullets.map((b) => (
                      <li
                        key={b}
                        className="flex items-center gap-2.5 text-[13px] font-normal text-[#3d3a40] dark:text-[#d0ced5]"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <Link
                      href={current.route}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#0f0f10] px-5 text-[13px] font-medium text-white transition-all hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
                    >
                      <span>Launch {current.title}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      href="/features"
                      className="inline-flex h-10 items-center justify-center rounded-full px-4 text-[13px] font-medium text-[#5f5d60] transition-colors hover:bg-black/[0.04] hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:bg-white/[0.06] dark:hover:text-white"
                    >
                      All Features
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Features;
