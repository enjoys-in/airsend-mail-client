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
  /** INR a month; null: priced on request. */
  monthly: number | null;
  features: string[];
  terms: string[];
  cta: { text: string; href: string };
}

const LARGE_PLANS: LargePlan[] = [
  {
    title: PLANS.teams.name,
    description: PLANS.teams.description,
    popular: true,
    monthly: PLANS.teams.monthly,
    features: [...planLimits(PLANS.teams), ...PLANS.teams.extras],
    terms: ["No setup fee", "Cancel anytime"],
    cta: { text: PLANS.teams.cta, href: "/h-panel" },
  },
  {
    title: "Custom",
    description: "For volumes or setups that don't fit a standard plan.",
    popular: false,
    monthly: null,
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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {LARGE_PLANS.map((plan) => (
        <div
          key={plan.title}
          className={cn(
            "relative flex flex-col justify-between rounded-3xl border p-7 transition-all md:p-8",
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
                "mt-1.5 text-sm font-normal",
                plan.popular ? "text-[#b2b0b8]" : "text-[#5f5d60] dark:text-[#9c9aa2]"
              )}
            >
              {plan.description}
            </p>

            <div className="mt-6 flex items-baseline gap-1">
              <span
                className={cn(
                  "text-5xl font-semibold tracking-[-0.04em]",
                  plan.popular ? "text-white" : "text-[#0f0f10] dark:text-white"
                )}
              >
                {plan.monthly === null ? "Let's talk" : formatInr(plan.monthly)}
              </span>
              <span
                className={cn(
                  "ml-2 text-xs font-normal",
                  plan.popular ? "text-[#9c9aa2]" : "text-[#827e85]"
                )}
              >
                {plan.monthly === null ? "Priced for your setup" : "INR / month"}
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
              "mt-8 flex flex-col items-center justify-between gap-4 border-t pt-6 sm:flex-row",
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
                "inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-full px-6 text-[13px] font-medium transition-colors sm:w-auto",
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
