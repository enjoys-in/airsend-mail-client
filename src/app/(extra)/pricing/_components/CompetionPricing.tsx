"use client";

import React from "react";
import { Sparkles, ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { PLANS, formatInr } from "./plans";

interface Competitor {
  name: string;
  badge?: string;
  plan_name: string;
  monthlyCost: string;
  domains: string;
  mailboxes: string;
  perDayEmail: string;
  storage: string;
  suiteCollab: string;
  workflows: string;
  highlight?: boolean;
}

const COMPARISON_DATA: Competitor[] = [
  {
    name: "Airsend Suite",
    badge: "All-in-One",
    plan_name: PLANS.startup.name,
    monthlyCost: `${formatInr(PLANS.startup.monthly)} / mo`,
    domains: PLANS.startup.domains,
    mailboxes: PLANS.startup.mailboxes,
    perDayEmail: `${PLANS.startup.emailsPerDay} per mailbox`,
    storage: `${PLANS.startup.storage} per mailbox`,
    suiteCollab: "Meet, Tasks & Files included (Workspace from Scaler)",
    workflows: "Upcoming",
    highlight: true,
  },
  {
    name: "Google Workspace",
    plan_name: "Business Starter",
    monthlyCost: "₹650+ / user/mo",
    domains: "1",
    mailboxes: "1 per user seat",
    perDayEmail: "2,000",
    storage: "30 GB pooled",
    suiteCollab: "Separate licensing",
    workflows: "Scripting / add-on",
  },
  {
    name: "MS Office 365",
    plan_name: "Business Basic",
    monthlyCost: "₹500+ / user/mo",
    domains: "1",
    mailboxes: "1 per user seat",
    perDayEmail: "10,000 (Internal)",
    storage: "50 GB",
    suiteCollab: "Teams bundled",
    workflows: "Power Automate (Complex)",
  },
  {
    name: "Zoho Mail",
    plan_name: "Mail Lite",
    monthlyCost: "₹99+ / user/mo",
    domains: "1",
    mailboxes: "Up to 5",
    perDayEmail: "300",
    storage: "5 GB",
    suiteCollab: "Add-on fees",
    workflows: "Zoho Flow (Separate)",
  },
  {
    name: "Resend",
    plan_name: "Hobby / Pro",
    monthlyCost: "$20+ (₹1,600+)",
    domains: "1 – 5",
    mailboxes: "API only (No Webmail)",
    perDayEmail: "100 / day (Hobby)",
    storage: "Log storage only",
    suiteCollab: "None (Developer API only)",
    workflows: "Webhooks only",
  },
  {
    name: "Hostinger / GoDaddy",
    plan_name: "Business Email",
    monthlyCost: "₹150+ / user/mo",
    domains: "1",
    mailboxes: "Per mailbox cost",
    perDayEmail: "250 – 500",
    storage: "10 GB",
    suiteCollab: "Basic webmail only",
    workflows: "Not supported",
  },
];

export const CompetionPricing = () => {
  return (
    <section className="relative border-b border-black/[0.06] bg-white py-16 md:py-24 dark:border-white/[0.06] dark:bg-[#0d0d11]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-14 max-w-3xl text-center">
          <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-[#f4f1f2] px-3 py-1 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#a2a0a6]">
            Market Comparison
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.04em] text-[#0f0f10] sm:text-4xl dark:text-white">
            Why teams choose Airsend over legacy providers
          </h2>
          <p className="mt-3 text-[15px] font-normal text-[#5f5d60] dark:text-[#a2a0a6]">
            Stop paying per-seat tax across 5 different subscriptions. Get mail delivery, Slack-style workspace, Google Meet-grade calls, tasks, files, and upcoming workflows in one unified hub.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {COMPARISON_DATA.map((item) => (
            <div
              key={item.name}
              className={cn(
                "relative flex flex-col justify-between rounded-3xl border p-6 transition-all",
                item.highlight
                  ? "ld-shadow-elevated border-black/[0.15] bg-[#0f0f10] text-[#f5f4f6] dark:border-white/[0.2] dark:bg-[#161620]"
                  : "border-black/[0.08] bg-[#fafafa] text-[#0f0f10] hover:border-black/[0.16] dark:border-white/[0.09] dark:bg-[#111117] dark:text-[#f5f4f6] dark:hover:border-white/[0.16]"
              )}
            >
              {item.highlight && (
                <div className="absolute -top-3 left-6">
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#0f0f10] px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-white dark:bg-[#f5f4f6] dark:text-[#0a0a0c]">
                    <Sparkles className="size-3" /> {item.badge}
                  </span>
                </div>
              )}

              <div>
                <div className="mb-4 flex items-start justify-between gap-2">
                  <div>
                    <h3
                      className={cn(
                        "text-lg font-semibold tracking-[-0.02em]",
                        item.highlight ? "text-white" : "text-[#0f0f10] dark:text-white"
                      )}
                    >
                      {item.name}
                    </h3>
                    <p
                      className={cn(
                        "text-xs font-normal",
                        item.highlight ? "text-[#9c9aa2]" : "text-[#827e85]"
                      )}
                    >
                      Tier: {item.plan_name}
                    </p>
                  </div>
                  <div
                    className={cn(
                      "text-right text-sm font-semibold",
                      item.highlight ? "text-emerald-400" : "text-[#0f0f10] dark:text-white"
                    )}
                  >
                    {item.monthlyCost}
                  </div>
                </div>

                <div
                  className={cn(
                    "space-y-3 border-t pt-4 text-xs",
                    item.highlight
                      ? "border-white/10"
                      : "border-black/[0.07] dark:border-white/[0.08]"
                  )}
                >
                  {[
                    ["Custom Domains", item.domains],
                    ["Mailboxes", item.mailboxes],
                    ["Daily Email Volume", item.perDayEmail],
                    ["Storage Included", item.storage],
                  ].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-2">
                      <span className={item.highlight ? "text-[#9c9aa2]" : "text-[#5f5d60] dark:text-[#9c9aa2]"}>
                        {label}
                      </span>
                      <span className={cn("font-medium", item.highlight ? "text-white" : "text-[#0f0f10] dark:text-[#e2e0e6]")}>
                        {value}
                      </span>
                    </div>
                  ))}
                  <div
                    className={cn(
                      "flex items-start justify-between gap-2 border-t pt-2.5",
                      item.highlight ? "border-white/10" : "border-black/[0.06] dark:border-white/[0.07]"
                    )}
                  >
                    <span className={item.highlight ? "text-[#9c9aa2]" : "text-[#5f5d60] dark:text-[#9c9aa2]"}>
                      Team Collab Suite
                    </span>
                    <span
                      className={cn(
                        "text-right font-medium",
                        item.highlight
                          ? "text-emerald-400"
                          : "text-[#3d3a40] dark:text-[#c7c5cc]"
                      )}
                    >
                      {item.suiteCollab}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className={item.highlight ? "text-[#9c9aa2]" : "text-[#5f5d60] dark:text-[#9c9aa2]"}>
                      Workflows &amp; Automation
                    </span>
                    <span
                      className={cn(
                        "text-right font-medium",
                        item.highlight
                          ? "text-[#c0b3ff]"
                          : "text-[#827e85] dark:text-[#9c9aa2]"
                      )}
                    >
                      {item.workflows}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className={cn(
                  "mt-6 border-t pt-4",
                  item.highlight ? "border-white/10" : "border-black/[0.06] dark:border-white/[0.07]"
                )}
              >
                {item.highlight ? (
                  <Link
                    href="/h-panel"
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-white text-[13px] font-medium text-[#0f0f10] transition-colors hover:bg-[#f0eef0]"
                  >
                    <span>Get Started with Airsend</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                ) : (
                  <div className="py-1.5 text-center text-xs font-normal text-[#827e85]">
                    Requires multiple separate add-ons
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CompetionPricing;
