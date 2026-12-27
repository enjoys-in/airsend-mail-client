"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Lock, ShieldAlert, ShieldCheck } from "lucide-react";

const VERIFICATION_ROWS = [
  { label: "alice@company.io", status: "Deliverable", tone: "emerald" },
  { label: "mx.company.io", status: "MX valid", tone: "emerald" },
  { label: "temp@throwaway.xyz", status: "Disposable", tone: "coral" },
  { label: "finance@acme.dev", status: "Deliverable", tone: "emerald" },
] as const;

const NUMBERED_PILLARS = [
  {
    num: "1",
    title: "Email retention and e-Discovery",
    desc: "Retain emails across your organization for a specified period to comply with company standards and to counter legal attacks. e-Discovery helps discover such retained emails quickly.",
  },
  {
    num: "2",
    title: "Detailed access, action, and delivery logs",
    desc: "The access and action logs in hPanel let you track what happens in your email accounts and monitor them for suspicious activities. Get information about when and where accounts were accessed from, what actions were taken during those sessions, and what emails were sent and received.",
  },
  {
    num: "3",
    title: "Plenty of storage to scale your business",
    desc: "If you want to grow your business, you need the resources to do it. Our hosted business email service offers up to 30 GB of storage space – plenty of room to receive and deliver emails. You can send 500 emails/day and automatic forwarding rules to redirect messages to other email accounts.",
  },
];

export const FeaturedSection = () => {
  return (
    <section className="relative border-b border-black/[0.06] bg-[#fafafa] dark:border-white/[0.06] dark:bg-[#0a0a0c]">
      <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 md:py-28 lg:px-8">
        {/* Intro */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-2xl text-center"
        >
          <h2 className="text-4xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#0f0f10] sm:text-5xl dark:text-[#f5f4f6]">
            Professional email address for your business
          </h2>
          <p className="mt-5 text-[15px] font-normal leading-relaxed text-[#5f5d60] sm:text-base dark:text-[#a2a0a6]">
            Quickly set up email sending with features like dynamic templates,
            real-time email validation, and deliverability insights. Manage your
            email infrastructure with tools for authentication, ISP monitoring,
            and advanced analytics.
          </p>
        </motion.div>

        {/* Upstream High-Contrast Split Bento Pair */}
        <div className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Dark Obsidian Contrast Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
            className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-black/[0.08] bg-[#0f0f10] p-8 text-[#f5f4f6] sm:p-10 lg:col-span-6 dark:border-white/[0.12] dark:bg-[#15151d]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#6d55c7]/25 blur-[90px]"
            />

            <div className="relative z-10">
              <h3 className="max-w-md text-3xl font-semibold leading-[1.1] tracking-[-0.035em] text-white sm:text-4xl">
                Secure, private, professional emails
              </h3>
              <p className="mt-4 max-w-lg text-[15px] font-normal leading-relaxed text-[#b2b0b8]">
                Unlike free personal email services, we provide industry-leading
                security measures to protect your email from unauthorized parties.
                Our servers have advanced protection to prevent spam, malware, and
                phishing attacks.
              </p>
            </div>

            <div className="relative z-10 mt-10 flex flex-wrap gap-2">
              {[
                { icon: ShieldCheck, label: "Spam filtering" },
                { icon: Lock, label: "Malware protection" },
                { icon: ShieldAlert, label: "Phishing defense" },
              ].map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-[#e7e5ec]"
                >
                  <Icon className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Warm Off-White Verification Bento Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-black/[0.08] bg-[#f4f1f2] p-8 sm:p-10 lg:col-span-6 dark:border-white/[0.09] dark:bg-[#111117]"
          >
            <div>
              <h3 className="text-3xl font-semibold leading-[1.1] tracking-[-0.035em] text-[#0f0f10] sm:text-4xl dark:text-white">
                Advanced Email{" "}
                <span className="text-[#6d55c7] dark:text-[#9f8cff]">
                  Verification
                </span>
              </h3>
              <p className="mt-4 max-w-lg text-[15px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                Ensure your emails reach real inboxes. Our powerful verification
                tool helps you maintain a clean and effective mailing list.
              </p>
            </div>

            {/* Cadence-style realistic verification preview card */}
            <div className="ld-shadow-elevated mt-8 rounded-2xl border border-black/[0.08] bg-white p-4 dark:border-white/[0.09] dark:bg-[#171720]">
              <div className="mb-3 flex items-center justify-between text-[11px] font-medium text-[#827e85] dark:text-[#8d8a93]">
                <span>Validation checks</span>
                <span className="font-mono">SMTP · MX · Syntax</span>
              </div>
              <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {VERIFICATION_ROWS.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <span className="truncate font-mono text-[#2c2a2f] dark:text-[#e2e0e6]">
                      {row.label}
                    </span>
                    <span
                      className={
                        row.tone === "emerald"
                          ? "inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400"
                          : "inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e84c45]/10 px-2 py-0.5 text-[10px] font-medium text-[#c93730] dark:text-[#f07d77]"
                      }
                    >
                      {row.tone === "emerald" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <ShieldAlert className="h-3 w-3" />
                      )}
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Upstream 1 · 2 · 3 Numbered Architectural Row */}
        <div className="mt-16 grid grid-cols-1 divide-y divide-black/[0.08] border-y border-black/[0.08] md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-white/[0.08] dark:border-white/[0.08]">
          {NUMBERED_PILLARS.map((item, idx) => (
            <motion.div
              key={item.num}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: idx * 0.06 }}
              className="py-8 md:px-7 md:py-10 md:first:pl-0 md:last:pr-0"
            >
              <div className="font-mono text-3xl font-semibold tracking-[-0.04em] text-[#0f0f10] dark:text-white">
                {item.num}
              </div>
              <h3 className="mt-5 text-xl font-semibold leading-snug tracking-[-0.025em] text-[#0f0f10] dark:text-[#f5f4f6]">
                {item.title}
              </h3>
              <p className="mt-3 text-[14px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                {item.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
