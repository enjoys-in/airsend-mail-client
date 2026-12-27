"use client";

import React from "react";
import { motion } from "framer-motion";

export const ListCard = ({
  heading,
  subheading,
  item,
}: {
  heading: string;
  subheading?: string;
  item?: { title: string; description: string }[];
}) => {
  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="border-b border-black/[0.07] pb-10 last:border-b-0 last:pb-0 dark:border-white/[0.08]"
    >
      <h2 className="text-2xl font-semibold tracking-[-0.03em] text-[#0f0f10] sm:text-3xl dark:text-white">
        {heading}
      </h2>
      {subheading && (
        <p className="mt-3 text-[15px] font-normal leading-7 text-[#5f5d60] dark:text-[#a2a0a6]">
          {subheading}
        </p>
      )}
      {item && item.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {item.map((entry) => (
            <div
              key={entry.title}
              className="rounded-2xl border border-black/[0.07] bg-[#fafafa] p-4 dark:border-white/[0.08] dark:bg-[#131319]"
            >
              <h3 className="text-sm font-semibold text-[#0f0f10] dark:text-white">
                {entry.title}
              </h3>
              <p className="mt-1 text-xs font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                {entry.description}
              </p>
            </div>
          ))}
        </div>
      )}
    </motion.section>
  );
};
