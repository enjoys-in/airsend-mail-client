"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

export const ContactUsSection = () => {
  return (
    <section className="relative overflow-hidden bg-[#fafafa] dark:bg-[#0a0a0c]">
      <div
        aria-hidden="true"
        className="landing-grid-bg landing-grid-mask-soft pointer-events-none absolute inset-0"
      />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 mx-auto flex max-w-[1200px] flex-col items-center px-4 py-24 text-center sm:px-6 md:py-32 lg:px-8"
      >
        <h2 className="text-4xl font-semibold leading-[1.04] tracking-[-0.045em] text-[#0f0f10] sm:text-6xl dark:text-[#f5f4f6]">
          Private. Secure. No ads.
        </h2>
        <p className="mt-5 max-w-lg text-[15px] font-normal leading-relaxed text-[#5f5d60] sm:text-base dark:text-[#a2a0a6]">
          Leave us a brief message and we&apos;ll contact you within 24 hours.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/h-panel"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0f0f10] px-7 text-sm font-medium text-white transition-all hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
          >
            <span>Dashboard</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/v2"
            className="inline-flex h-11 items-center justify-center rounded-full border border-black/[0.12] bg-white px-7 text-sm font-medium text-[#0f0f10] transition-colors hover:border-black/25 hover:bg-[#f4f1f2] dark:border-white/[0.14] dark:bg-[#131318] dark:text-[#f5f4f6] dark:hover:border-white/25 dark:hover:bg-[#1b1b23]"
          >
            Mailbox
          </Link>
        </div>
      </motion.div>
    </section>
  );
};
