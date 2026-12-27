"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Search,
  Bug,
  Calendar,
  Layers,
  CheckSquare,
  FileText,
  Video,
  Bot,
  Mail,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Clock,
  Zap,
  Download,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CHANGE_LOGS } from "./data";
import { APP_VERSION } from "@/constants/version";
import { WINDOWS_APP_URL } from "@/constants/desktop";
import { PixelMosaic } from "@/app/_components/landing/pixel-mosaic";

const SUITE_PRODUCTS = [
  { name: "Tasks", icon: CheckSquare, href: "/v2/tasks", badge: "Tickets & Agile" },
  { name: "Files", icon: FileText, href: "/v2/files", badge: "Cloud Storage" },
  { name: "Workspace", icon: Layers, href: "/v2/workspace", badge: "Slack + Teams" },
  { name: "Meet", icon: Video, href: "/v2/workspace/calls", badge: "Google Meet" },
  { name: "Meeting Bot", icon: Bot, href: "/v2/workspace/calls", badge: "AI Assistant" },
  { name: "Calendar", icon: Calendar, href: "/v2/calender", badge: "CalDAV Sync" },
  { name: "Webmail", icon: Mail, href: "/v2/u/mail", badge: "Encrypted Mail" },
];

interface ChangeRow {
  kind: "improvement" | "fix";
  title: string;
  desc: string;
  raw: string;
}

function parseChangeEntry(text: string, kind: ChangeRow["kind"]): ChangeRow {
  const parts = text.split("—");
  const title = parts[0]?.trim() || text;
  const desc = parts.slice(1).join("—").trim();
  return { kind, title, desc, raw: text };
}

export default function ChangelogPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMajorVersion, setSelectedMajorVersion] = useState<string>("all");
  const [openVersions, setOpenVersions] = useState<Set<string>>(() =>
    CHANGE_LOGS[0] ? new Set([CHANGE_LOGS[0].versionNumber]) : new Set()
  );

  const majorVersions = useMemo(() => {
    const set = new Set<string>();
    CHANGE_LOGS.forEach((log) => {
      const parts = log.versionNumber.split(".");
      if (parts.length >= 2) {
        set.add(`v${parts[0]}.${parts[1]}`);
      }
    });
    return Array.from(set).slice(0, 7);
  }, []);

  const filteredLogs = useMemo(() => {
    return CHANGE_LOGS.filter((log) => {
      if (selectedMajorVersion !== "all") {
        const prefix = selectedMajorVersion.replace("v", "");
        if (!log.versionNumber.startsWith(prefix)) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesVersion = log.versionNumber.toLowerCase().includes(q);
        const matchesDate = log.date.toLowerCase().includes(q);
        const matchesImprovements = log.improvements.some((item) =>
          item.toLowerCase().includes(q)
        );
        const matchesBugfixes = log.bugfixes.some((item) =>
          item.toLowerCase().includes(q)
        );
        return matchesVersion || matchesDate || matchesImprovements || matchesBugfixes;
      }
      return true;
    });
  }, [searchQuery, selectedMajorVersion]);

  const toggleVersion = (version: string) => {
    setOpenVersions((prev) => {
      const next = new Set(prev);
      if (next.has(version)) next.delete(version);
      else next.add(version);
      return next;
    });
  };

  const allExpanded =
    filteredLogs.length > 0 &&
    filteredLogs.every((l) => openVersions.has(l.versionNumber));

  const toggleAll = () => {
    if (allExpanded) {
      setOpenVersions(new Set());
    } else {
      setOpenVersions(new Set(filteredLogs.map((l) => l.versionNumber)));
    }
  };

  const getProductPill = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes("desktop app")) {
      return { name: "Download for Windows", href: WINDOWS_APP_URL, icon: Download };
    }
    if (lower.includes("task") || lower.includes("ticket")) {
      return { name: "Open Tasks", href: "/v2/tasks", icon: CheckSquare };
    }
    if (lower.includes("file") || lower.includes("storage")) {
      return { name: "Open Files", href: "/v2/files", icon: FileText };
    }
    if (lower.includes("workspace") || lower.includes("channel")) {
      return { name: "Open Workspace", href: "/v2/workspace", icon: Layers };
    }
    if (lower.includes("meet") || lower.includes("video call")) {
      return { name: "Open Meet", href: "/v2/workspace/calls", icon: Video };
    }
    if (lower.includes("bot") || lower.includes("transcribe")) {
      return { name: "Meeting Bot", href: "/v2/workspace/calls", icon: Bot };
    }
    if (lower.includes("calendar") || lower.includes("rsvp")) {
      return { name: "Open Calendar", href: "/v2/calender", icon: Calendar };
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-[#fafafa] text-[#0f0f10] dark:bg-[#0a0a0c] dark:text-[#f5f4f6]">
      {/* Hero Header */}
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

        <div className="relative z-10 mx-auto max-w-[1100px] px-4 pb-12 pt-10 sm:px-6 md:pb-14 md:pt-12 lg:px-8">
          <div className="mb-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-[#827e85]">
              <Link href="/" className="transition-colors hover:text-[#0f0f10] dark:hover:text-white">
                Home
              </Link>
              <ChevronRight className="size-3.5" />
              <span className="font-medium text-[#0f0f10] dark:text-white">Changelog</span>
            </div>
            <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#3d3a40] dark:border-white/[0.1] dark:bg-[#131318] dark:text-[#d4d2d8]">
              Current: v{APP_VERSION}
            </span>
          </div>

          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-[#f4f1f2] px-3.5 py-1 text-[11px] font-medium text-[#3d3a40] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#d4d2d8]">
              <Sparkles className="size-3.5 text-[#6d55c7] dark:text-[#9580ff]" />
              <span>Airsend Release Stream</span>
              <span className="h-1 w-1 rounded-full bg-black/25 dark:bg-white/25" />
              <span>Live Updates</span>
            </div>

            <h1 className="mt-4 text-4xl font-semibold leading-[1.04] tracking-[-0.045em] text-[#0f0f10] sm:text-5xl dark:text-[#f5f4f6]">
              What&apos;s New in Airsend
            </h1>

            <p className="mx-auto mt-3.5 max-w-2xl text-[15px] font-normal leading-relaxed text-[#5f5d60] sm:text-base dark:text-[#a2a0a6]">
              Explore feature releases, suite integrations, and major performance updates across Tasks, Files, Workspaces, Video Meet, Meeting Bot, and Calendar.
            </p>

            {/* Suite Products Quick Link Bar */}
            <div className="mt-7 border-t border-black/[0.06] pt-5 dark:border-white/[0.07]">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#827e85]">
                Explore Added Products
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {SUITE_PRODUCTS.map((prod) => (
                  <Link
                    key={prod.name}
                    href={prod.href}
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 py-1.5 text-xs font-medium text-[#2c2a2f] transition-colors hover:border-black/20 hover:bg-[#f4f1f2] dark:border-white/[0.09] dark:bg-[#131318] dark:text-[#d4d2d8] dark:hover:border-white/20 dark:hover:bg-[#1b1b23]"
                  >
                    <prod.icon className="size-3.5 shrink-0 opacity-75" />
                    <span>{prod.name}</span>
                    <span className="hidden text-[10px] font-normal text-[#827e85] sm:inline">
                      ({prod.badge})
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content: Search + Compact Accordions with Scrollable Table */}
      <section className="bg-white py-10 md:py-14 dark:bg-[#0d0d11]">
        <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8">
          {/* Search & Filter Controls */}
          <div className="mb-6 rounded-2xl border border-black/[0.08] bg-[#fafafa] p-3 sm:p-4 dark:border-white/[0.09] dark:bg-[#131318]">
            <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#827e85]" />
                <input
                  type="text"
                  placeholder="Search releases, tasks, files, meet, bugfixes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 w-full rounded-full border border-black/[0.09] bg-white pl-10 pr-14 text-xs font-normal text-[#0f0f10] placeholder:text-[#827e85] focus:border-black/25 focus:outline-none sm:text-[13px] dark:border-white/[0.1] dark:bg-[#0d0d12] dark:text-[#f5f4f6] dark:focus:border-white/25"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-[#827e85] hover:text-[#0f0f10] dark:hover:text-white"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none sm:pb-0">
                <button
                  type="button"
                  onClick={() => setSelectedMajorVersion("all")}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                    selectedMajorVersion === "all"
                      ? "bg-[#0f0f10] text-white dark:bg-[#f5f4f6] dark:text-[#0a0a0c]"
                      : "text-[#5f5d60] hover:bg-black/[0.05] hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:bg-white/[0.06] dark:hover:text-white"
                  )}
                >
                  All Versions
                </button>
                {majorVersions.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSelectedMajorVersion(v)}
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors",
                      selectedMajorVersion === v
                        ? "bg-[#0f0f10] text-white dark:bg-[#f5f4f6] dark:text-[#0a0a0c]"
                        : "text-[#5f5d60] hover:bg-black/[0.05] hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:bg-white/[0.06] dark:hover:text-white"
                    )}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#827e85]">
              <span>
                {filteredLogs.length} release{filteredLogs.length !== 1 ? "s" : ""}
                {searchQuery ? ` matching "${searchQuery}"` : ""}
              </span>
              <div className="flex items-center gap-3">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedMajorVersion("all");
                    }}
                    className="font-medium text-[#0f0f10] underline underline-offset-4 dark:text-white"
                  >
                    Reset filters
                  </button>
                )}
                {filteredLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleAll}
                    className="font-medium text-[#5f5d60] transition-colors hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:text-white"
                  >
                    {allExpanded ? "Collapse all" : "Expand all"}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Accordion List */}
          {filteredLogs.length === 0 ? (
            <div className="rounded-2xl border border-black/[0.08] bg-[#fafafa] p-12 text-center dark:border-white/[0.09] dark:bg-[#111117]">
              <Search className="mx-auto mb-3 size-7 text-[#827e85]" />
              <h3 className="text-base font-semibold text-[#0f0f10] dark:text-white">
                No changelog entries found
              </h3>
              <p className="mt-1 text-xs font-normal text-[#827e85]">
                Try searching with a different keyword or reset your version filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedMajorVersion("all");
                }}
                className="mt-4 inline-flex h-9 items-center rounded-full border border-black/[0.12] bg-white px-4 text-xs font-medium text-[#0f0f10] hover:bg-[#f4f1f2] dark:border-white/[0.14] dark:bg-[#181821] dark:text-white"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.07] overflow-hidden rounded-2xl border border-black/[0.08] bg-[#fafafa] dark:divide-white/[0.08] dark:border-white/[0.09] dark:bg-[#111117]">
              {filteredLogs.map((log, index) => {
                const isLatest =
                  index === 0 &&
                  selectedMajorVersion === "all" &&
                  !searchQuery;
                const isOpen =
                  Boolean(searchQuery.trim()) ||
                  openVersions.has(log.versionNumber);

                const rows: ChangeRow[] = [
                  ...log.improvements.map((t) => parseChangeEntry(t, "improvement")),
                  ...log.bugfixes.map((t) => parseChangeEntry(t, "fix")),
                ];

                return (
                  <div key={log.versionNumber} className="bg-white dark:bg-[#111117]">
                    {/* Accordion Header */}
                    <button
                      type="button"
                      onClick={() => toggleVersion(log.versionNumber)}
                      aria-expanded={isOpen}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#fafafa] sm:px-6 sm:py-4 dark:hover:bg-[#16161f]"
                    >
                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        <span className="font-mono text-base font-semibold tracking-[-0.025em] text-[#0f0f10] sm:text-lg dark:text-white">
                          v{log.versionNumber}
                        </span>
                        {isLatest && (
                          <span className="inline-flex items-center rounded-full bg-[#0f0f10] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-white dark:bg-[#f5f4f6] dark:text-[#0a0a0c]">
                            Latest
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 text-xs font-normal text-[#827e85]">
                          <Clock className="size-3.5" />
                          <span>{log.date}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-3">
                        {log.improvements.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-600/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-400/25 dark:text-emerald-300">
                            <Zap className="size-3" />
                            <span>{log.improvements.length}</span>
                          </span>
                        )}
                        {log.bugfixes.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#e84c45]/20 bg-[#e84c45]/10 px-2 py-0.5 text-[11px] font-medium text-[#c93730] dark:border-[#f0645e]/25 dark:text-[#f07d77]">
                            <Bug className="size-3" />
                            <span>{log.bugfixes.length}</span>
                          </span>
                        )}
                        <ChevronDown
                          className={cn(
                            "size-4 shrink-0 text-[#827e85] transition-transform duration-200",
                            isOpen && "rotate-180 text-[#0f0f10] dark:text-white"
                          )}
                        />
                      </div>
                    </button>

                    {/* Expanded Scrollable Table */}
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden border-t border-black/[0.06] bg-[#fafafa] dark:border-white/[0.07] dark:bg-[#0d0d12]"
                        >
                          <div className="p-4 sm:p-5">
                            {isLatest && (
                              <div className="mb-3 flex justify-end">
                                <Link
                                  href="/v2/tasks"
                                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0f0f10] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
                                >
                                  <span>Launch Apps Suite</span>
                                  <ArrowRight className="size-3.5" />
                                </Link>
                              </div>
                            )}

                            {/* Scrollable X + Y Table */}
                            <div className="max-h-[380px] overflow-auto rounded-xl border border-black/[0.08] bg-white dark:border-white/[0.09] dark:bg-[#131319]">
                              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                                <thead className="sticky top-0 z-10 border-b border-black/[0.07] bg-[#f4f1f2] text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#5f5d60] dark:border-white/[0.08] dark:bg-[#181822] dark:text-[#a2a0a6]">
                                  <tr>
                                    <th className="w-28 px-4 py-2.5">Type</th>
                                    <th className="w-[34%] px-4 py-2.5">Change</th>
                                    <th className="px-4 py-2.5">Details</th>
                                    <th className="w-40 px-4 py-2.5 text-right">Link</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                                  {rows.map((row, i) => {
                                    const pill =
                                      row.kind === "improvement"
                                        ? getProductPill(row.raw)
                                        : null;
                                    return (
                                      <tr
                                        key={`${log.versionNumber}-${i}`}
                                        className="align-top transition-colors hover:bg-[#fafafa] dark:hover:bg-white/[0.025]"
                                      >
                                        <td className="px-4 py-3">
                                          {row.kind === "improvement" ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                              <Zap className="size-2.5" />
                                              New
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-[#e84c45]/10 px-2 py-0.5 text-[10px] font-semibold text-[#c93730] dark:text-[#f07d77]">
                                              <Bug className="size-2.5" />
                                              Fix
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-4 py-3 font-medium leading-relaxed text-[#0f0f10] dark:text-[#f5f4f6]">
                                          {row.title}
                                        </td>
                                        <td className="px-4 py-3 font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                                          {row.desc || "—"}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                          {pill ? (
                                            <Link
                                              href={pill.href}
                                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-black/[0.08] bg-[#f4f1f2] px-2.5 py-0.5 text-[10.5px] font-medium text-[#2c2a2f] transition-colors hover:bg-[#e8e5e8] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#d4d2d8] dark:hover:bg-white/[0.1]"
                                            >
                                              <pill.icon className="size-3" />
                                              <span>{pill.name}</span>
                                              <ExternalLink className="size-2.5 opacity-60" />
                                            </Link>
                                          ) : (
                                            <span className="text-[#a4a0a8] dark:text-[#5c5963]">
                                              —
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
