"use client";

import React from "react";
import Link from "next/link";
import {
  CheckSquare,
  FileText,
  Layers,
  Video,
  Bot,
  Calendar,
  Shield,
  Terminal,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  ChevronRight,
  Workflow,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_VERSION } from "@/constants/version";
import { PixelMosaic } from "@/app/_components/landing/pixel-mosaic";

const CORE_SUITE_PILLARS = [
  {
    id: "tasks",
    title: "Tasks & Ticket Tracker",
    tag: "TICKETS",
    badgeColor:
      "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/25",
    icon: CheckSquare,
    iconBg:
      "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20",
    route: "/v2/tasks",
    description:
      "Manage tickets, customer issues, bug reports, and sprint tasks with Kaneo-powered Kanban boards, custom workflows, priorities, and tags.",
    highlights: [
      "Visual Kanban boards with drag-and-drop status stages",
      "Custom ticket priority matrix (Urgent, High, Medium, Low)",
      "Multi-label classification, subtasks, and rich markdown descriptions",
      "Integrated with user roles and workspace projects",
    ],
  },
  {
    id: "files",
    title: "Files & Cloud Storage",
    tag: "STORAGE",
    badgeColor:
      "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300 dark:border-amber-400/25",
    icon: FileText,
    iconBg:
      "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20",
    route: "/v2/files",
    description:
      "A centralized file manager to upload, organize, tag, preview, and securely share documents, attachments, and multimedia across your team.",
    highlights: [
      "Fast multi-file drag-and-drop upload with status verification",
      "Instant in-browser document, image, audio, and PDF previews",
      "Hierarchical folder trees, search by tag, and storage quotas",
      "Bring your own storage: S3-compatible buckets, Google Drive or Telegram, per organization",
      "Share links with expiry and passwords, resumable uploads, and a 30-day Trash",
    ],
  },
  {
    id: "workspace",
    title: "Workspace (Slack + Teams)",
    tag: "COLLAB",
    badgeColor:
      "bg-indigo-500/10 text-indigo-700 border-indigo-500/20 dark:text-indigo-300 dark:border-indigo-400/25",
    icon: Layers,
    iconBg:
      "bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/10 dark:text-indigo-400 dark:border-indigo-500/20",
    route: "/v2/workspace",
    description:
      "The best of Slack and Microsoft Teams in one place: real-time channels, direct messages, voice rooms, message threads, reactions, and team presence.",
    highlights: [
      "Public and private team channels with pin & notification controls",
      "Direct 1-on-1 messages with live typing indicators & presence",
      "Voice lounges for spontaneous audio drop-in conversations",
      "Reactions, rich file attachments, and searchable message history",
    ],
  },
  {
    id: "meet",
    title: "Airsend Meet",
    tag: "GOOGLE MEET",
    badgeColor:
      "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-300 dark:border-rose-400/25",
    icon: Video,
    iconBg:
      "bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20",
    route: "/v2/workspace/calls",
    description:
      "Google Meet-grade video conferencing: instant meetings, shareable 10-character room codes (`xxx-yyyy-zzz`), dynamic participant grid, and whiteboard.",
    highlights: [
      "Instant 1-click meeting creation and green room preview lobby",
      "Crisp HD video, active speaker detection, and screen sharing",
      "Built-in collaborative whiteboard and host meeting controls",
      "Interactive hand raising, emojis, and live captions overlay",
    ],
  },
  {
    id: "meeting-bot",
    title: "Meeting Bot Assistant",
    tag: "AI ASSISTANT",
    badgeColor:
      "bg-violet-500/10 text-violet-700 border-violet-500/20 dark:text-violet-300 dark:border-violet-400/25",
    icon: Bot,
    iconBg:
      "bg-violet-50 text-violet-700 border-violet-200/70 dark:bg-violet-500/10 dark:text-violet-400 dark:border-violet-500/20",
    route: "/v2/workspace/calls",
    description:
      "An intelligent automated bot that attends your meetings, records audio, transcribes conversations in real time, and produces concise meeting minutes.",
    highlights: [
      "Summon bot to any instant or scheduled meeting room with 1 click",
      "Live speech-to-text transcript generation with speaker labels",
      "Automated summary generation and action item extraction",
      "Posts meeting notes directly to your workspace channel or email",
    ],
  },
  {
    id: "calendar",
    title: "Calendar & Scheduling",
    tag: "CALDAV",
    badgeColor:
      "bg-pink-500/10 text-pink-700 border-pink-500/20 dark:text-pink-300 dark:border-pink-400/25",
    icon: Calendar,
    iconBg:
      "bg-pink-50 text-pink-700 border-pink-200/70 dark:bg-pink-500/10 dark:text-pink-400 dark:border-pink-500/20",
    route: "/v2/calender",
    description:
      "A complete CalDAV-integrated schedule manager: day/week/month views, timezone adjustments, event reminders, and inbox RSVP buttons.",
    highlights: [
      "RSVP directly from inbox emails (Yes, Maybe, No) with event preview",
      "Repeating events (daily, weekly, monthly, yearly) and timezone sync",
      "One-click launch of attached Google Meet or Airsend video rooms",
      "Live two-way CalDAV synchronization across all your devices",
      "AI connectors: manage your calendar from Claude, ChatGPT and other MCP assistants",
    ],
  },
  {
    id: "workflows",
    title: "Workflows & Automation",
    tag: "UPCOMING",
    badgeColor:
      "bg-[#6d55c7]/10 text-[#6d55c7] border-[#6d55c7]/25 dark:bg-[#9580ff]/12 dark:text-[#b7a7ff] dark:border-[#9580ff]/30",
    icon: Workflow,
    iconBg:
      "bg-violet-50 text-violet-700 border-violet-200/70 dark:bg-violet-500/10 dark:text-violet-400 dark:border-violet-500/20",
    route: "/v2/workspace/workflows",
    isUpcoming: true,
    description:
      "Visual low-code automation engine: connect email webhooks, triggers, background jobs, and approval pipelines without complex code.",
    highlights: [
      "Visual DAG pipeline builder with conditional branching & retries",
      "Event triggers: new email, webhook, form submission, or cron",
      "Compatible with Windmill, Kestra, and Activepieces runners",
      "Full step-level execution logs, secret management & payload replay",
    ],
  },
];

const PLATFORM_CAPABILITIES = [
  {
    category: "Security & Privacy",
    icon: Shield,
    items: [
      { title: "End-to-End PGP Encryption", desc: "Password-protected or key-based encryption for confidential communications." },
      { title: "Zero-Tracker Privacy", desc: "Blocks spy pixels, tracker domains, and link tracking redirects automatically." },
      { title: "Sieve Filter Engine", desc: "Custom server-side scripting rules to sort, tag, auto-reply, or forward emails." },
      { title: "BIMI, SPF, DKIM & DMARC", desc: "Cryptographically authenticated email with verified brand logo badges." },
    ],
  },
  {
    category: "Developer & API Power",
    icon: Terminal,
    items: [
      { title: "Transactional REST API", desc: "Modern developer-first API to send, queue, track, and parse messages." },
      { title: "Custom SMTP & IMAP Relay", desc: "Plug any client or server directly into our high-deliverability cluster." },
      { title: "Webhooks & Event Bridge", desc: "Real-time socket and HTTP webhooks for message events, delivery, and sync." },
      { title: "Shared Mailboxes & Aliases", desc: "Manage team addresses, send-as aliases, and delegated access from one inbox." },
      { title: "MCP Server for AI Assistants", desc: "Connect Claude, ChatGPT, Claude Code or Cursor to your mail and calendar with secure sign-in or personal API keys." },
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#fafafa] text-[#0f0f10] dark:bg-[#0a0a0c] dark:text-[#f5f4f6]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-black/[0.06] dark:border-white/[0.06]">
        <div
          aria-hidden="true"
          className="landing-grid-bg landing-grid-mask-hero pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-40"
        >
          <PixelMosaic variant="top" className="h-full w-full px-1" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#fafafa] dark:to-[#0a0a0c]" />
        </div>

        <div className="relative z-10 mx-auto max-w-[1200px] px-4 pb-16 pt-10 sm:px-6 md:pb-24 md:pt-14 lg:px-8">
          <div className="mb-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-[#827e85]">
              <Link href="/" className="transition-colors hover:text-[#0f0f10] dark:hover:text-white">
                Home
              </Link>
              <ChevronRight className="size-3.5" />
              <span className="font-medium text-[#0f0f10] dark:text-white">Features</span>
            </div>
            <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#3d3a40] dark:border-white/[0.1] dark:bg-[#131318] dark:text-[#d4d2d8]">
              v{APP_VERSION} Live
            </span>
          </div>

          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-[#f4f1f2] px-3.5 py-1 text-[11px] font-medium text-[#3d3a40] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#d4d2d8]">
              <Sparkles className="size-3.5 text-[#6d55c7] dark:text-[#9580ff]" />
              <span>Airsend Platform v{APP_VERSION}</span>
              <span className="h-1 w-1 rounded-full bg-black/25 dark:bg-white/25" />
              <span>Unified Workspace</span>
            </div>

            <h1 className="mt-5 text-4xl font-semibold leading-[1.04] tracking-[-0.045em] text-[#0f0f10] sm:text-5xl lg:text-[62px] dark:text-[#f5f4f6]">
              Every Tool Your Team Needs, All in One Workspace.
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-[15px] font-normal leading-relaxed text-[#5f5d60] sm:text-base lg:text-lg dark:text-[#a2a0a6]">
              Manage tickets, upload files, collaborate in real-time channels, host Google Meet-grade video calls, and summon automated meeting bots—seamlessly linked together.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/v2/tasks"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0f0f10] px-6 text-sm font-medium text-white transition-colors hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
              >
                <span>Launch Workspace Apps</span>
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/change-logs"
                className="inline-flex h-11 items-center rounded-full border border-black/[0.12] bg-white px-5 text-sm font-medium text-[#0f0f10] transition-colors hover:border-black/25 hover:bg-[#f4f1f2] dark:border-white/[0.14] dark:bg-[#131318] dark:text-[#f5f4f6] dark:hover:border-white/25 dark:hover:bg-[#1b1b23]"
              >
                View v{APP_VERSION} Changelog
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Core Suite Pillars Grid */}
      <section className="border-b border-black/[0.06] bg-white py-16 md:py-24 dark:border-white/[0.06] dark:bg-[#0d0d11]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.035em] text-[#0f0f10] sm:text-4xl dark:text-white">
              The 6 Core Suite Pillars
            </h2>
            <p className="mt-2 text-sm font-normal text-[#5f5d60] dark:text-[#a2a0a6]">
              Click any app below to open its dedicated module directly.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {CORE_SUITE_PILLARS.map((pillar) => (
              <div
                key={pillar.id}
                id={pillar.id}
                className="group scroll-mt-24 flex flex-col justify-between rounded-3xl border border-black/[0.08] bg-[#fafafa] p-6 transition-all hover:border-black/[0.16] dark:border-white/[0.09] dark:bg-[#111117] dark:hover:border-white/[0.18]"
              >
                <div>
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div
                      className={cn(
                        "flex size-10 items-center justify-center rounded-xl border",
                        pillar.iconBg
                      )}
                    >
                      <pillar.icon className="size-5" />
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]",
                        pillar.badgeColor
                      )}
                    >
                      {pillar.tag}
                    </span>
                  </div>

                  <h3 className="text-lg font-semibold tracking-[-0.02em] text-[#0f0f10] dark:text-white">
                    {pillar.title}
                  </h3>

                  <p className="mt-2 text-[13px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                    {pillar.description}
                  </p>

                  <ul className="mt-4 space-y-2 border-t border-black/[0.06] pt-4 dark:border-white/[0.07]">
                    {pillar.highlights.map((hl) => (
                      <li
                        key={hl}
                        className="flex items-start gap-2 text-xs font-normal text-[#3d3a40] dark:text-[#c7c5cc]"
                      >
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-black/[0.06] pt-4 dark:border-white/[0.07]">
                  {pillar.isUpcoming ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6d55c7] dark:text-[#b2a1ff]">
                      <Sparkles className="size-3.5" />
                      <span>Upcoming Release</span>
                    </span>
                  ) : (
                    <Link
                      href={pillar.route}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0f0f10] transition-opacity hover:opacity-75 dark:text-white"
                    >
                      <span>Open {pillar.title.split(" ")[0]}</span>
                      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  )}
                  <span className="font-mono text-[10px] text-[#827e85]">
                    {pillar.isUpcoming ? "Coming Soon" : pillar.route}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Developer Capabilities */}
      <section className="border-b border-black/[0.06] bg-[#fafafa] py-16 md:py-24 dark:border-white/[0.06] dark:bg-[#0a0a0c]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-black/[0.08] bg-white p-6 sm:p-10 dark:border-white/[0.09] dark:bg-[#111117]">
            <div className="mb-10 max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/20 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300">
                <Shield className="size-3" />
                Enterprise Architecture
              </span>
              <h2 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-[#0f0f10] sm:text-3xl dark:text-white">
                Built on High-Performance Security &amp; Protocols
              </h2>
              <p className="mt-2 text-sm font-normal text-[#5f5d60] dark:text-[#a2a0a6]">
                Beyond workspace and meetings, Airsend provides battle-tested infrastructure for transactional relay, domain authentication, and end-to-end privacy.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              {PLATFORM_CAPABILITIES.map((group) => (
                <div key={group.category} className="space-y-4">
                  <div className="flex items-center gap-2.5 border-b border-black/[0.07] pb-3 dark:border-white/[0.08]">
                    <group.icon className="size-4 text-[#0f0f10] dark:text-white" />
                    <h3 className="text-base font-semibold text-[#0f0f10] dark:text-white">
                      {group.category}
                    </h3>
                  </div>

                  <div className="space-y-2.5">
                    {group.items.map((item) => (
                      <div
                        key={item.title}
                        className="rounded-2xl border border-black/[0.06] bg-[#fafafa] p-4 dark:border-white/[0.07] dark:bg-[#16161e]"
                      >
                        <h4 className="text-[13px] font-semibold text-[#0f0f10] dark:text-white">
                          {item.title}
                        </h4>
                        <p className="mt-1 text-xs font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                          {item.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="relative overflow-hidden bg-white py-20 md:py-28 dark:bg-[#0d0d11]">
        <div
          aria-hidden="true"
          className="landing-grid-bg landing-grid-mask-soft pointer-events-none absolute inset-0"
        />
        <div className="relative z-10 mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-semibold tracking-[-0.04em] text-[#0f0f10] sm:text-5xl dark:text-white">
            Ready to experience the unified Airsend Suite?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] font-normal text-[#5f5d60] dark:text-[#a2a0a6]">
            Tasks, Files, Workspace, Google Meet-grade calls, and Meeting Bot are all ready.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/v2/u/mail"
              className="inline-flex h-11 items-center rounded-full bg-[#0f0f10] px-7 text-sm font-medium text-white transition-colors hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
            >
              Open Webmail
            </Link>
            <Link
              href="/v2/workspace"
              className="inline-flex h-11 items-center rounded-full border border-black/[0.12] bg-white px-6 text-sm font-medium text-[#0f0f10] transition-colors hover:border-black/25 hover:bg-[#f4f1f2] dark:border-white/[0.14] dark:bg-[#131318] dark:text-[#f5f4f6] dark:hover:border-white/25 dark:hover:bg-[#1b1b23]"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
