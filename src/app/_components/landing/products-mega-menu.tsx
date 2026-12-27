"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  Mail,
  Globe,
  Terminal,
  Calendar,
  BookOpen,
  Sparkles,
  Shield,
  ArrowUpRight,
  CheckSquare,
  FolderSync,
  MessagesSquare,
  Video,
  Bot,
  LayoutGrid,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { IMAP_WEB_URL } from "@/constants/imap-web";

export interface ProductItem {
  id: string;
  title: string;
  tag?: string;
  description: string;
  route: string;
  icon: React.ComponentType<{ className?: string }>;
  group: "Mail & API" | "Collaboration" | "Productivity";
}

/** Products hosted outside this app open in a new tab. */
const linkTarget = (route: string) =>
  route.startsWith("http")
    ? { target: "_blank", rel: "noopener noreferrer" }
    : {};

export const PRODUCTS: ProductItem[] = [
  {
    id: "webmail",
    title: "Webmail Client",
    tag: "ENCRYPTED",
    description:
      "End-to-end encrypted inbox, sieve filters, smart categorization & custom aliases.",
    route: "/v2/u/mail",
    icon: Mail,
    group: "Mail & API",
  },
  {
    id: "imap-web",
    title: "IMAP Web Client",
    tag: "TESTING",
    description:
      "Mail and calendar for any IMAP mailbox. Try the test version.",
    route: IMAP_WEB_URL,
    icon: Globe,
    group: "Mail & API",
  },
  {
    id: "calendar",
    title: "Calendar & Scheduling",
    tag: "CALDAV",
    description:
      "CalDAV-synced schedules, event invites, inbox RSVPs, timezone coordination, and AI assistant connectors.",
    route: "/v2/calender",
    icon: Calendar,
    group: "Mail & API",
  },
  {
    id: "api",
    title: "Email API & Relay",
    tag: "DEVELOPERS",
    description:
      "High-deliverability REST API, webhooks, and custom SMTP relay for transactional emails.",
    route: "/docs/getting-started",
    icon: Terminal,
    group: "Mail & API",
  },
  {
    id: "workspace",
    title: "Workspace (Slack + Teams)",
    tag: "COLLAB",
    description:
      "Real-time channels, direct messages, voice lounges, threads, and team presence.",
    route: "/v2/workspace",
    icon: MessagesSquare,
    group: "Collaboration",
  },
  {
    id: "meet",
    title: "Airsend Meet",
    tag: "GOOGLE MEET",
    description:
      "Google Meet-grade HD video calling, screen sharing, lobby room, and dynamic tiles.",
    route: "/v2/workspace/calls",
    icon: Video,
    group: "Collaboration",
  },
  {
    id: "meeting-bot",
    title: "Meeting Bot",
    tag: "AI ASSISTANT",
    description:
      "Autonomous bot to attend meetings, transcribe live audio & record action items.",
    route: "/v2/workspace/calls",
    icon: Bot,
    group: "Collaboration",
  },
  {
    id: "tasks",
    title: "Task & Ticket Management",
    tag: "TICKETS",
    description:
      "Manage tickets, agile Kanban boards, issue workflows, priorities, and custom tags.",
    route: "/v2/tasks",
    icon: CheckSquare,
    group: "Productivity",
  },
  {
    id: "files",
    title: "Files & Cloud Storage",
    tag: "STORAGE",
    description:
      "Upload and organize files, instant media previews, tagging, secure sharing, and bring-your-own storage.",
    route: "/v2/files",
    icon: FolderSync,
    group: "Productivity",
  },
];

const GROUP_ORDER: ProductItem["group"][] = [
  "Mail & API",
  "Collaboration",
  "Productivity",
];

const PLATFORM_LINKS = [
  { label: "Docs & API", href: "/docs", icon: BookOpen, desc: "Guides & references" },
  { label: "Changelog", href: "/change-logs", icon: Sparkles, desc: "Latest releases" },
  { label: "Security", href: "/how-we-handle-mails", icon: Shield, desc: "Architecture & PGP" },
  { label: "All Features", href: "/features", icon: LayoutGrid, desc: "Full suite overview" },
];

interface ProductsMegaMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export const ProductsMegaMenu = ({
  isOpen,
  onClose,
  onMouseEnter,
  onMouseLeave,
}: ProductsMegaMenuProps) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.99 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onMouseEnter={onMouseEnter}
          onMouseLeave={() => {
            setHoveredId(null);
            onMouseLeave?.();
          }}
          className="hidden md:block absolute left-4 right-4 sm:left-6 sm:right-6 lg:left-8 lg:right-8 top-full z-50 pt-2"
        >
          {/* Vercel-style clean architectural panel spanning the exact nav inner width */}
          <div className="overflow-hidden rounded-2xl border border-black/[0.08] bg-white shadow-[0_2px_6px_rgba(0,0,0,0.04),0_20px_50px_-14px_rgba(15,15,16,0.16)] dark:border-white/[0.1] dark:bg-[#0d0d11] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.03)_inset,0_24px_60px_-14px_rgba(0,0,0,0.88)]">
            <div className="grid grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_215px]">
              {/* 3 Calm Product Columns */}
              {GROUP_ORDER.map((groupName, colIdx) => {
                const items = PRODUCTS.filter((p) => p.group === groupName);
                return (
                  <div
                    key={groupName}
                    className={cn(
                      "p-4",
                      colIdx > 0 && "lg:border-l lg:border-black/[0.05] lg:dark:border-white/[0.06]",
                      colIdx === 1 && "border-l border-black/[0.05] dark:border-white/[0.06]",
                      colIdx === 2 && "border-t border-black/[0.05] lg:border-t-0 dark:border-white/[0.06]"
                    )}
                  >
                    <p className="mb-2.5 px-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#827e85] dark:text-[#78757f]">
                      {groupName}
                    </p>

                    <div className="space-y-0.5">
                      {items.map((product) => {
                        const isHovered = hoveredId === product.id;
                        return (
                          <Link
                            key={product.id}
                            href={product.route}
                            {...linkTarget(product.route)}
                            onClick={onClose}
                            onMouseEnter={() => setHoveredId(product.id)}
                            className="relative flex items-start gap-3 rounded-xl px-2.5 py-2.5 transition-colors"
                          >
                            {/* Gliding Vercel-smooth hover backdrop */}
                            {isHovered && (
                              <motion.span
                                layoutId="mega-menu-hover-pill"
                                transition={{
                                  type: "spring",
                                  stiffness: 480,
                                  damping: 36,
                                  mass: 0.6,
                                }}
                                className="absolute inset-0 -z-0 rounded-xl bg-[#f4f3f5] dark:bg-white/[0.055]"
                              />
                            )}

                            <span
                              className={cn(
                                "relative z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150",
                                isHovered
                                  ? "border-black/[0.14] bg-white text-[#0f0f10] shadow-[0_1px_2px_rgba(0,0,0,0.05)] dark:border-white/[0.18] dark:bg-[#191922] dark:text-white"
                                  : "border-black/[0.07] bg-[#fafafa] text-[#5f5d60] dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-[#9c9aa2]"
                              )}
                            >
                              <product.icon className="h-4 w-4" />
                            </span>

                            <div className="relative z-10 min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={cn(
                                    "truncate text-[13px] font-medium transition-colors",
                                    isHovered
                                      ? "text-[#0f0f10] dark:text-white"
                                      : "text-[#1f1e22] dark:text-[#e5e3ea]"
                                  )}
                                >
                                  {product.title}
                                </span>
                                <ArrowUpRight
                                  className={cn(
                                    "h-3.5 w-3.5 shrink-0 text-[#5f5d60] transition-all duration-150 dark:text-[#a2a0a6]",
                                    isHovered
                                      ? "translate-x-0 translate-y-0 opacity-100"
                                      : "-translate-x-0.5 translate-y-0.5 opacity-0"
                                  )}
                                />
                              </div>
                              <p className="mt-0.5 line-clamp-2 text-[12px] font-normal leading-[1.45] text-[#727078] dark:text-[#8d8a93]">
                                {product.description}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Subtle Right Rail: Platform Links */}
              <div className="flex flex-col justify-between border-l border-t border-black/[0.06] bg-[#fafafa] p-4 lg:border-t-0 dark:border-white/[0.07] dark:bg-[#111117]">
                <div>
                  <p className="mb-2.5 px-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#827e85] dark:text-[#78757f]">
                    Platform
                  </p>
                  <div className="space-y-0.5">
                    {PLATFORM_LINKS.map((item) => {
                      const isHovered = hoveredId === `plat-${item.label}`;
                      return (
                        <Link
                          key={item.label}
                          href={item.href}
                          onClick={onClose}
                          onMouseEnter={() => setHoveredId(`plat-${item.label}`)}
                          className="relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors"
                        >
                          {isHovered && (
                            <motion.span
                              layoutId="mega-menu-hover-pill"
                              transition={{
                                type: "spring",
                                stiffness: 480,
                                damping: 36,
                                mass: 0.6,
                              }}
                              className="absolute inset-0 -z-0 rounded-lg bg-black/[0.045] dark:bg-white/[0.06]"
                            />
                          )}
                          <item.icon
                            className={cn(
                              "relative z-10 h-3.5 w-3.5 shrink-0 transition-colors",
                              isHovered
                                ? "text-[#0f0f10] dark:text-white"
                                : "text-[#727078] dark:text-[#8d8a93]"
                            )}
                          />
                          <div className="relative z-10 min-w-0 flex-1">
                            <div
                              className={cn(
                                "text-[13px] font-medium leading-tight",
                                isHovered
                                  ? "text-[#0f0f10] dark:text-white"
                                  : "text-[#2c2a2f] dark:text-[#d8d6dd]"
                              )}
                            >
                              {item.label}
                            </div>
                            <div className="text-[11px] font-normal text-[#827e85] dark:text-[#7c7983]">
                              {item.desc}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-black/[0.06] px-2.5 pt-3 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.07] dark:text-[#9c9aa2]">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span>Airsend Platform</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface MobileProductsAccordionProps {
  isOpen: boolean;
  onToggle: () => void;
  onItemClick: () => void;
}

export const MobileProductsAccordion = ({
  isOpen,
  onToggle,
  onItemClick,
}: MobileProductsAccordionProps) => {
  return (
    <div className="overflow-hidden rounded-xl border border-black/[0.07] bg-[#f4f1f2]/60 dark:border-white/[0.08] dark:bg-white/[0.03]">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm font-medium text-[#0f0f10] transition-colors hover:bg-black/[0.03] dark:text-white dark:hover:bg-white/[0.04]"
      >
        <span>Products</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-[#5f5d60] transition-transform duration-200 dark:text-[#a2a0a6]",
            isOpen && "rotate-180"
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-black/[0.06] dark:border-white/[0.07]"
          >
            <div className="space-y-3 p-2.5">
              {GROUP_ORDER.map((groupName) => (
                <div key={groupName}>
                  <p className="mb-1 px-2 text-[10px] font-medium uppercase tracking-[0.06em] text-[#827e85]">
                    {groupName}
                  </p>
                  <div className="space-y-0.5">
                    {PRODUCTS.filter((p) => p.group === groupName).map((product) => (
                      <Link
                        key={product.id}
                        href={product.route}
                        {...linkTarget(product.route)}
                        onClick={onItemClick}
                        className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-xs transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-black/[0.07] bg-white text-[#5f5d60] dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#a2a0a6]">
                          <product.icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="truncate font-medium text-[#0f0f10] dark:text-white">
                          {product.title}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
