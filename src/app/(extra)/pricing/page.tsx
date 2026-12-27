import { pageMetadata } from "@/lib/meta/MetaTags";
import React from "react";
import MainPricing from "./_components/MainPricing";
import PricingPage from "./_components/NewPlans";
import CompetionPricing from "./_components/CompetionPricing";
import ComparePlanDetails from "./_components/ComparePlanDetails";
import { SUPPORT_EMAIL } from "@/lib/support";
import { FILE_SIZE_LIMIT, MESSAGE_SIZE_LIMIT, PLANS } from "./_components/plans";
import Link from "next/link";
import { ArrowRight, HelpCircle, Workflow } from "lucide-react";

export const metadata = pageMetadata("pricing");

const FAQS = [
  {
    q: "Can I connect multiple custom domains?",
    a: `Yes, on every paid plan: ${PLANS.startup.name} includes ${PLANS.startup.domains} domains, ${PLANS.scaler.name} ${PLANS.scaler.domains} and ${PLANS.professional.name} ${PLANS.professional.domains}, and ${PLANS.teams.name} has no domain limit. ${PLANS.free.name} includes ${PLANS.free.domains}. We check the MX, SPF, DKIM and DMARC records of each one.`,
  },
  {
    q: "How does mailbox storage work?",
    a: `Every mailbox gets the storage of your plan, from ${PLANS.free.storage} on ${PLANS.free.name} to ${PLANS.teams.storage} on ${PLANS.teams.name}. It holds mail and attachments, and one message can be up to ${MESSAGE_SIZE_LIMIT}.`,
  },
  {
    q: "Does Files use my mailbox storage?",
    a: `No. Your organization connects its own storage (S3-compatible, Google Drive or Telegram), so Files has no quota from us. One file can be up to ${FILE_SIZE_LIMIT}, or less if your storage provider allows less.`,
  },
  {
    q: "Which apps are included?",
    a: `Mail, Calendar, Tasks, Files and Airsend Meet come with every plan. Workspace team chat starts with ${PLANS.scaler.name}. There are no per-seat fees.`,
  },
  {
    q: "How do I upgrade, switch or cancel?",
    a: "Email us or write to us in the support chat, and our team changes your plan. There is no setup fee and you can cancel at any time.",
  },
  {
    q: "Can I move from Google Workspace or Office 365?",
    a: "Yes. The import tool copies your existing mail over IMAP, and we can help you with the DNS records.",
  },
];

export default function Pricing() {
  return (
    <div className="min-h-screen bg-[#fafafa] text-[#0f0f10] dark:bg-[#0a0a0c] dark:text-[#f5f4f6]">
      {/* 1. Core Plans Hero + Tiers */}
      <PricingPage />

      {/* 2. Teams and custom plans */}
      <MainPricing />

      {/* 3. Detailed Matrix Feature Comparison */}
      <ComparePlanDetails />

      {/* 4. Competitor Market Comparison */}
      <CompetionPricing />

      {/* 5. Workflows Teaser Banner */}
      <section className="border-b border-black/[0.06] bg-[#fafafa] py-16 md:py-20 dark:border-white/[0.06] dark:bg-[#0a0a0c]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-black/[0.08] bg-[#f4f1f2] p-8 md:p-12 dark:border-white/[0.1] dark:bg-[#13131b]">
            <div
              aria-hidden="true"
              className="landing-grid-bg landing-grid-mask-soft pointer-events-none absolute inset-0"
            />
            <div className="relative z-10 max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-[#6d55c7]/25 bg-[#6d55c7]/10 px-3 py-1 text-[11px] font-medium text-[#6d55c7] dark:border-[#9580ff]/30 dark:bg-[#9580ff]/12 dark:text-[#b7a7ff]">
                <Workflow className="size-3.5" /> Upcoming Feature
              </div>
              <h3 className="text-2xl font-semibold tracking-[-0.03em] text-[#0f0f10] md:text-3xl dark:text-white">
                Visual Workflow Automation &amp; DAG Pipelines
              </h3>
              <p className="mt-3 text-[15px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                Build automations across email, webhooks and your other tools without code. It is not available yet.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Link
                  href="/features"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0f0f10] px-5 text-[13px] font-medium text-white transition-colors hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
                >
                  <span>Explore Features</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Pricing FAQ Section */}
      <section className="bg-white py-16 md:py-24 dark:bg-[#0d0d11]">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-[#f4f1f2] px-3 py-1 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#a2a0a6]">
              Frequently Asked Questions
            </span>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.04em] text-[#0f0f10] dark:text-white">
              Got questions? We&apos;ve got answers.
            </h2>
            <p className="mt-2 text-sm font-normal text-[#5f5d60] dark:text-[#a2a0a6]">
              Billing, limits and what each plan includes.
            </p>
          </div>

          <div className="mx-auto grid max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
            {FAQS.map((faq) => (
              <div
                key={faq.q}
                className="flex flex-col justify-between rounded-2xl border border-black/[0.08] bg-[#fafafa] p-6 dark:border-white/[0.09] dark:bg-[#111117]"
              >
                <div>
                  <h4 className="flex items-start gap-2.5 text-[15px] font-semibold tracking-[-0.015em] text-[#0f0f10] dark:text-white">
                    <HelpCircle className="mt-0.5 size-4 shrink-0 text-[#6d55c7] dark:text-[#9580ff]" />
                    <span>{faq.q}</span>
                  </h4>
                  <p className="mt-2.5 pl-6 text-[13px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                    {faq.a}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 text-center text-xs font-normal text-[#827e85]">
            Have another question?{" "}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-[#0f0f10] underline decoration-black/25 underline-offset-4 hover:decoration-[#0f0f10] dark:text-white dark:decoration-white/30 dark:hover:decoration-white"
            >
              Email us &rarr;
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
