import React from "react";
import { PricingCard } from "./PricingCard";

const MainPricing = () => {
  return (
    <section className="relative border-b border-black/[0.06] bg-white py-16 md:py-24 dark:border-white/[0.06] dark:bg-[#0d0d11]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-black/[0.08] bg-[#f4f1f2] px-3 py-1 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#a2a0a6]">
            Teams &amp; Custom
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.04em] text-[#0f0f10] sm:text-5xl dark:text-white">
            Room for larger teams
          </h2>
          <p className="mt-3 text-[15px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
            More mailboxes, more storage and higher sending limits, or a plan sized to your setup.
          </p>
        </div>

        <div className="mx-auto xl:w-10/12">
          <PricingCard />
        </div>

        <div className="mt-10 text-center">
          <p className="text-xs font-normal text-[#827e85]">
            Prices in INR. Applicable local taxes may apply. 14-day money-back satisfaction guarantee on paid subscriptions.
          </p>
        </div>
      </div>
    </section>
  );
};

export default MainPricing;
