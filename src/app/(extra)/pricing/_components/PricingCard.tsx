import React from "react";
import { Check, Sparkles, ArrowRight } from "lucide-react";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/support";
import { cn } from "@/lib/utils";
import { PLANS, formatInr, planLimits } from "./plans";

interface LargePlan {
  title: string;
  description: string;
  popular: boolean;
  price: string;
  priceNote: string;
  features: string[];
  terms: string[];
  cta: { text: string; href: string };
}

const LARGE_PLANS: LargePlan[] = [
  {
    title: PLANS.teams.name,
    description: PLANS.teams.description,
    popular: true,
    price: formatInr(PLANS.teams.monthly),
    priceNote: "INR / month",
    features: [...planLimits(PLANS.teams), ...PLANS.teams.extras],
    terms: ["No setup fee", "Cancel anytime"],
    cta: { text: PLANS.teams.cta, href: "/h-panel" },
  },
  {
    title: "Self-Hosted",
    description: "Run all of Airsend on your own server, with your data in your hands.",
    popular: false,
    price: "Setup cost",
    priceNote: "One-time, quoted for your setup + optional monthly maintenance",
    features: [
      "Every feature in Teams",
      "Installed on your server or cloud",
      "Your own domains and branding",
      "Storage limited only by your server",
      "Mailbox count agreed with you",
      "Setup, DNS and migration done with you",
      "Optional monthly maintenance & support",
    ],
    terms: ["One-time setup", "Maintenance only if you need it"],
    cta: { text: "Get a setup quote", href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Airsend self-hosted setup")}` },
  },
  {
    title: "Custom",
    description: "For volumes or setups that don't fit a standard plan.",
    popular: false,
    price: "Let's talk",
    priceNote: "Priced for your setup",
    features: [
      "Mailboxes and storage sized to your team",
      "Higher daily sending limits",
      "Higher API rate limits",
      "Multi-organization setups",
      "Your own relay servers",
      "Support terms agreed with you",
    ],
    terms: ["Quoted by email"],
    cta: { text: "Talk to us", href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Airsend custom plan")}` },
  },
];

export const PricingCard = () => {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {LARGE_PLANS.map((plan) => (
        <div
          key={plan.title}
          className={cn(
            "relative flex flex-col justify-between rounded-3xl border p-7 transition-all",
            plan.popular
              ? "ld-shadow-elevated border-black/[0.15] bg-[#0f0f10] text-[#f5f4f6] dark:border-white/[0.2] dark:bg-[#161620]"
              : "border-black/[0.08] bg-[#f4f1f2]/70 text-[#0f0f10] dark:border-white/[0.09] dark:bg-[#121218] dark:text-[#f5f4f6]"
          )}
        >
          {plan.popular && (
            <div className="absolute -top-3 right-6">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#0f0f10] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-white dark:bg-[#f5f4f6] dark:text-[#0a0a0c]">
                <Sparkles className="size-3" /> For larger teams
              </span>
            </div>
          )}

          <div>
            <h3
              className={cn(
                "text-2xl font-semibold tracking-[-0.03em]",
                plan.popular ? "text-white" : "text-[#0f0f10] dark:text-white"
              )}
            >
              {plan.title}
            </h3>
            <p
              className={cn(
                "mt-1.5 text-sm font-normal lg:min-h-10",
                plan.popular ? "text-[#b2b0b8]" : "text-[#5f5d60] dark:text-[#9c9aa2]"
              )}
            >
              {plan.description}
            </p>

            <div className="mt-6">
              <span
                className={cn(
                  "block text-4xl font-semibold tracking-[-0.04em]",
                  plan.popular ? "text-white" : "text-[#0f0f10] dark:text-white"
                )}
              >
                {plan.price}
              </span>
              <span
                className={cn(
                  "mt-2 block text-xs font-normal lg:min-h-8",
                  plan.popular ? "text-[#9c9aa2]" : "text-[#827e85]"
                )}
              >
                {plan.priceNote}
              </span>
            </div>

            <div
              className={cn(
                "mt-7 space-y-3 border-t pt-6",
                plan.popular ? "border-white/10" : "border-black/[0.07] dark:border-white/[0.08]"
              )}
            >
              {plan.features.map((feature) => (
                <div key={feature} className="flex items-center gap-3 text-sm font-normal">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
                    <Check className="size-3 stroke-[2.5]" />
                  </span>
                  <span className={plan.popular ? "text-[#e5e3ea]" : "text-[#2c2a2f] dark:text-[#d8d6dd]"}>
                    {feature}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div
            className={cn(
              "mt-8 flex flex-col items-center justify-between gap-4 border-t pt-6 sm:flex-row lg:flex-col lg:items-stretch",
              plan.popular ? "border-white/10" : "border-black/[0.07] dark:border-white/[0.08]"
            )}
          >
            <div
              className={cn(
                "flex flex-wrap gap-x-3 gap-y-1 text-xs font-normal",
                plan.popular ? "text-[#9c9aa2]" : "text-[#5f5d60] dark:text-[#9c9aa2]"
              )}
            >
              {plan.terms.map((term, idx) => (
                <span key={idx}>&bull; {term}</span>
              ))}
            </div>
            <Link
              href={plan.cta.href}
              className={cn(
                "inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-full px-6 text-[13px] font-medium transition-colors sm:w-auto lg:w-full",
                plan.popular
                  ? "bg-white text-[#0f0f10] hover:bg-[#f0eef0]"
                  : "bg-[#0f0f10] text-white hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
              )}
            >
              <span>{plan.cta.text}</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
};

export default PricingCard;
