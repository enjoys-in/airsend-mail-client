"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Plus, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { faqs } from "./faq-data";
import { cn } from "@/lib/utils";

export default function FAQ() {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);

  return (
    <section className="relative border-b border-black/[0.06] bg-white dark:border-white/[0.06] dark:bg-[#0d0d11]">
      <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 md:py-28 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Upstream Sticky Left Title Column */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <span className="inline-flex items-center rounded-full border border-black/[0.09] bg-[#f4f1f2] px-3 py-1 text-[11px] font-medium text-[#5f5d60] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#a2a0a6]">
                FAQ
              </span>
              <h2 className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#0f0f10] sm:text-5xl dark:text-[#f5f4f6]">
                Frequently Asked Questions
              </h2>
              <div className="mt-6">
                <Link
                  href="/faq"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-black/[0.12] bg-white px-5 text-[13px] font-medium text-[#0f0f10] transition-colors hover:border-black/25 hover:bg-[#f4f1f2] dark:border-white/[0.14] dark:bg-[#131318] dark:text-[#f5f4f6] dark:hover:border-white/25 dark:hover:bg-[#1b1b23]"
                >
                  <span>View All</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Clean Hairline Accordion */}
          <div className="divide-y divide-black/[0.08] border-y border-black/[0.08] lg:col-span-7 dark:divide-white/[0.08] dark:border-white/[0.08]">
            {faqs.map((faq, index) => {
              const isOpen = expandedIndex === index;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    onClick={() => setExpandedIndex(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left transition-colors hover:opacity-80"
                  >
                    <span className="text-[15px] font-medium leading-snug text-[#0f0f10] sm:text-base dark:text-[#f5f4f6]">
                      {faq.question}
                    </span>
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-[#fafafa] text-[#0f0f10] transition-transform duration-200 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#f5f4f6]",
                        isOpen && "rotate-45"
                      )}
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: "easeOut" }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 pr-8 text-[14px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                          {faq.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
