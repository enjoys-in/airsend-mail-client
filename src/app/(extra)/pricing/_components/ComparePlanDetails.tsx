"use client";

import React, { useState } from "react";
import { Check, Minus, HelpCircle, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SUPPORT_EMAIL } from "@/lib/support";
import { cn } from "@/lib/utils";
import { FILE_SIZE_LIMIT, MESSAGE_SIZE_LIMIT, PLANS, WEBHOOKS_PER_ACCOUNT, formatInr, type Plan, type PlanId } from "./plans";

interface PlanDetail {
  feature: string;
  category: "Core & Limits" | "Security & Deliverability" | "Automation & Mail" | "Suite & Collaboration" | "Developer & API";
  tooltip: string;
  /** "true" is a tick, "-" a dash, "Upcoming" a badge; anything else is shown as it is. */
  values: Record<PlanId, string>;
}

const COLUMNS: Plan[] = [PLANS.free, PLANS.startup, PLANS.scaler, PLANS.professional, PLANS.teams];

const all = (value: string): Record<PlanId, string> => ({
  free: value,
  startup: value,
  scaler: value,
  professional: value,
  teams: value,
});

type PlanLimit =
  | "domains" | "mailboxes" | "storage" | "emailsPerDay" | "aliases"
  | "organizations" | "templates" | "apiSendPerMin" | "apiGetPerMin";

const each = (limit: PlanLimit): Record<PlanId, string> => ({
  free: PLANS.free[limit],
  startup: PLANS.startup[limit],
  scaler: PLANS.scaler[limit],
  professional: PLANS.professional[limit],
  teams: PLANS.teams[limit],
});

const PLAN_DETAILS: PlanDetail[] = [
  {
    category: "Suite & Collaboration",
    feature: "Tasks & Ticket Boards",
    tooltip: "Kanban boards and tickets with your own stages",
    values: all("true"),
  },
  {
    category: "Suite & Collaboration",
    feature: "Files",
    tooltip: "Upload, preview, tag and share files. Each organization connects its own storage: S3-compatible, Google Drive or Telegram",
    values: all("Your storage"),
  },
  {
    category: "Suite & Collaboration",
    feature: "Largest File in Files",
    tooltip: "Biggest single file you can upload. Google Drive, S3 and Telegram accounts can have lower limits of their own",
    values: all(FILE_SIZE_LIMIT),
  },
  {
    category: "Suite & Collaboration",
    feature: "Airsend Meet (Video Calls)",
    tooltip: "Video calls with room codes and screen sharing",
    values: all("true"),
  },
  {
    category: "Suite & Collaboration",
    feature: "Calendar & Events",
    tooltip: "Events, scheduling, CalDAV sync and RSVP from the inbox",
    values: all("true"),
  },
  {
    category: "Suite & Collaboration",
    feature: "Workspace (Channels & DMs)",
    tooltip: "Public and private channels and direct messages",
    values: { free: "-", startup: "-", scaler: "true", professional: "true", teams: "true" },
  },
  {
    category: "Suite & Collaboration",
    feature: "Workspace Voice Channels",
    tooltip: "Drop-in voice channels for your team",
    values: { free: "-", startup: "-", scaler: "-", professional: "true", teams: "true" },
  },
  {
    category: "Suite & Collaboration",
    feature: "AI Meeting Bot",
    tooltip: "Joins your meetings, transcribes them and notes action items",
    values: all("Upcoming"),
  },
  {
    category: "Suite & Collaboration",
    feature: "Workflows & Automations",
    tooltip: "Visual workflow builder with triggers, filters and webhooks",
    values: all("Upcoming"),
  },
  {
    category: "Core & Limits",
    feature: "Domains",
    tooltip: "Custom domains you can link and verify with MX, SPF, DKIM and DMARC",
    values: each("domains"),
  },
  {
    category: "Core & Limits",
    feature: "Mailboxes",
    tooltip: "Mailboxes across all your domains",
    values: each("mailboxes"),
  },
  {
    category: "Core & Limits",
    feature: "Storage per Mailbox",
    tooltip: "Mail and attachments kept in each mailbox",
    values: each("storage"),
  },
  {
    category: "Core & Limits",
    feature: "Emails per Day",
    tooltip: "Sending limit for each mailbox, across webmail, SMTP and the API",
    values: each("emailsPerDay"),
  },
  {
    category: "Core & Limits",
    feature: "Message Size",
    tooltip: "Largest email, with all its attachments",
    values: all(MESSAGE_SIZE_LIMIT),
  },
  {
    category: "Core & Limits",
    feature: "Organizations",
    tooltip: "Separate organizations under one account",
    values: each("organizations"),
  },
  {
    category: "Security & Deliverability",
    feature: "Spam Filtering",
    tooltip: "Score-based filtering with sender blocklists",
    values: all("true"),
  },
  {
    category: "Security & Deliverability",
    feature: "Phishing Checks",
    tooltip: "Checks links and spoofed senders",
    values: all("true"),
  },
  {
    category: "Security & Deliverability",
    feature: "SPF, DKIM & DMARC",
    tooltip: "Signing for your domain, with DNS checks that say what is wrong",
    values: all("true"),
  },
  {
    category: "Security & Deliverability",
    feature: "Blocked & Allowed Senders",
    tooltip: "Block or always allow an address or a whole domain",
    values: all("true"),
  },
  {
    category: "Security & Deliverability",
    feature: "Custom Relay Server",
    tooltip: "Send through your own smart host",
    values: { free: "-", startup: "-", scaler: "-", professional: "-", teams: "true" },
  },
  {
    category: "Automation & Mail",
    feature: "Aliases per Mailbox",
    tooltip: "Extra addresses that deliver to the same mailbox",
    values: each("aliases"),
  },
  {
    category: "Automation & Mail",
    feature: "Email Templates",
    tooltip: "Saved templates you can reuse",
    values: each("templates"),
  },
  {
    category: "Automation & Mail",
    feature: "Catch-All Address",
    tooltip: "Receive mail sent to any unassigned address on your domain",
    values: all("true"),
  },
  {
    category: "Automation & Mail",
    feature: "Auto-Reply & Vacation",
    tooltip: "Automatic replies and out-of-office messages",
    values: { free: "-", startup: "true", scaler: "true", professional: "true", teams: "true" },
  },
  {
    category: "Automation & Mail",
    feature: "Forwarding Rules",
    tooltip: "Forward or redirect mail on the server",
    values: { free: "-", startup: "true", scaler: "true", professional: "true", teams: "true" },
  },
  {
    category: "Automation & Mail",
    feature: "Remove Airsend Footer",
    tooltip: "Send without the \"Sent via Airsend\" line",
    values: { free: "-", startup: "true", scaler: "true", professional: "true", teams: "true" },
  },
  {
    category: "Automation & Mail",
    feature: "Campaigns",
    tooltip: "Email campaigns to an audience",
    values: all("Upcoming"),
  },
  {
    category: "Developer & API",
    feature: "SMTP & API Access",
    tooltip: "Send from your own apps over SMTP or the REST API",
    values: all("true"),
  },
  {
    category: "Developer & API",
    feature: "IMAP",
    tooltip: "Sync with Apple Mail, Thunderbird and Outlook",
    values: { free: "-", startup: "true", scaler: "true", professional: "true", teams: "true" },
  },
  {
    category: "Developer & API",
    feature: "Webhooks per Mailbox",
    tooltip: "HTTP notifications for mail events",
    values: all(WEBHOOKS_PER_ACCOUNT),
  },
  {
    category: "Developer & API",
    feature: "Delivery Logs",
    tooltip: "Searchable log of incoming and outgoing mail",
    values: { free: "-", startup: "-", scaler: "true", professional: "true", teams: "true" },
  },
  {
    category: "Developer & API",
    feature: "Open & Click Tracking",
    tooltip: "See when a message is opened or a link is clicked",
    values: { free: "-", startup: "-", scaler: "true", professional: "true", teams: "true" },
  },
  {
    category: "Developer & API",
    feature: "API Send Requests / min",
    tooltip: "Send calls a minute",
    values: each("apiSendPerMin"),
  },
  {
    category: "Developer & API",
    feature: "API Read Requests / min",
    tooltip: "Read calls a minute",
    values: each("apiGetPerMin"),
  },
];

const CATEGORIES = [
  "All Features",
  "Suite & Collaboration",
  "Core & Limits",
  "Security & Deliverability",
  "Automation & Mail",
  "Developer & API",
] as const;

export const Available = () => (
  <span className="inline-flex size-5 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">
    <Check className="size-3.5 stroke-[2.5]" />
  </span>
);

export const NotAvailable = () => (
  <span className="inline-flex size-5 items-center justify-center rounded-full text-[#b0acb4] dark:text-[#56535c]">
    <Minus className="size-3.5" />
  </span>
);

const ValidInput = ({ text }: { text: string }) => {
  if (text === "true") {
    return <Available />;
  }
  if (text === "-" || !text) {
    return <NotAvailable />;
  }
  if (text.toLowerCase() === "upcoming") {
    return (
      <Badge
        variant="outline"
        className="border-[#6d55c7]/25 bg-[#6d55c7]/10 px-2 py-0 text-[10px] font-semibold uppercase text-[#6d55c7] dark:border-[#9580ff]/30 dark:bg-[#9580ff]/12 dark:text-[#b7a7ff]"
      >
        Upcoming
      </Badge>
    );
  }
  return (
    <span className="text-xs font-medium text-[#2c2a2f] dark:text-[#e2e0e6]">
      {text}
    </span>
  );
};

const ComparePlanDetails = () => {
  const [activeCategory, setActiveCategory] = useState<string>("All Features");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredPlans = PLAN_DETAILS.filter((plan) => {
    const matchesCategory =
      activeCategory === "All Features" || plan.category === activeCategory;
    const matchesSearch =
      plan.feature.toLowerCase().includes(searchQuery.toLowerCase()) ||
      plan.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <section className="relative border-b border-black/[0.06] bg-[#fafafa] py-16 md:py-24 dark:border-white/[0.06] dark:bg-[#0a0a0c]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-[#f4f1f2] px-3 py-1 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#a2a0a6]">
            Detailed Comparison
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.04em] text-[#0f0f10] sm:text-4xl dark:text-white">
            Compare all features side-by-side
          </h2>
          <p className="mt-3 text-[15px] font-normal text-[#5f5d60] dark:text-[#a2a0a6]">
            From single developer hobby projects to enterprise-scale email delivery and team collaboration.
          </p>
        </div>

        {/* Filter bar & Search */}
        <div className="mb-6 flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex w-full items-center gap-1 overflow-x-auto rounded-full border border-black/[0.08] bg-white p-1 sm:w-auto dark:border-white/[0.09] dark:bg-[#131318]">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  "whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                  activeCategory === cat
                    ? "bg-[#0f0f10] text-white dark:bg-[#f5f4f6] dark:text-[#0a0a0c]"
                    : "text-[#5f5d60] hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:text-white"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#827e85]" />
            <input
              type="text"
              placeholder="Search features..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-full rounded-full border border-black/[0.09] bg-white pl-9 pr-3.5 text-xs font-normal text-[#0f0f10] placeholder:text-[#827e85] focus:border-black/25 focus:outline-none dark:border-white/[0.1] dark:bg-[#131318] dark:text-[#f5f4f6] dark:focus:border-white/25"
            />
          </div>
        </div>

        {/* Comparison Table Container */}
        <div className="relative overflow-x-auto rounded-3xl border border-black/[0.08] bg-white dark:border-white/[0.09] dark:bg-[#111117]">
          <div className="min-w-[860px] border-b border-black/[0.08] bg-[#f4f1f2]/80 px-6 py-4 dark:border-white/[0.08] dark:bg-[#15151d]">
            <div className="grid grid-cols-12 items-center gap-4">
              <div className="col-span-4">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5f5d60] dark:text-[#9c9aa2]">
                  Feature / Capability
                </span>
              </div>
              <div className="col-span-8 grid grid-cols-5 gap-2 text-center">
                {COLUMNS.map((plan) => (
                  <div
                    key={plan.id}
                    className={cn(
                      "px-2",
                      plan.id === "startup" &&
                        "rounded-xl border border-black/[0.08] bg-white py-1.5 dark:border-white/[0.12] dark:bg-[#1c1c26]"
                    )}
                  >
                    <div className="text-sm font-semibold text-[#0f0f10] dark:text-white">{plan.name}</div>
                    <div className="text-[11px] font-normal text-[#6b676e] dark:text-[#a2a0a6]">
                      {plan.monthly === 0 ? "₹0 forever" : `${formatInr(plan.monthly)}/mo`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="min-w-[860px] divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {filteredPlans.length === 0 ? (
              <div className="py-12 text-center text-sm font-normal text-[#827e85]">
                No features matched your search &quot;{searchQuery}&quot;.
              </div>
            ) : (
              filteredPlans.map((plan) => (
                <div
                  key={plan.feature}
                  className="grid grid-cols-12 items-center gap-4 px-6 py-3.5 transition-colors hover:bg-[#fafafa] dark:hover:bg-white/[0.025]"
                >
                  <div className="col-span-4 flex items-center gap-2">
                    <span className="text-xs font-medium text-[#2c2a2f] dark:text-[#e2e0e6]">
                      {plan.feature}
                    </span>
                    <span
                      title={plan.tooltip}
                      className="cursor-help text-[#827e85] hover:text-[#0f0f10] dark:hover:text-white"
                    >
                      <HelpCircle className="size-3" />
                    </span>
                  </div>

                  <div className="col-span-8 grid grid-cols-5 items-center gap-2 text-center">
                    {COLUMNS.map((column) => (
                      <div
                        key={column.id}
                        className={cn(
                          "flex justify-center",
                          column.id === "startup" && "rounded-lg bg-[#f4f1f2]/70 py-1 dark:bg-white/[0.03]"
                        )}
                      >
                        <ValidInput text={plan.values[column.id]} />
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-col items-center justify-between gap-4 text-xs font-normal text-[#827e85] sm:flex-row">
          <div>
            Features marked Upcoming are not available yet.
          </div>
          <div>
            Need higher limits?{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-[#0f0f10] underline decoration-black/25 underline-offset-4 hover:decoration-[#0f0f10] dark:text-white dark:decoration-white/30 dark:hover:decoration-white"
            >
              Talk to us &rarr;
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ComparePlanDetails;
