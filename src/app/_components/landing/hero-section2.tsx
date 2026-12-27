"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Zap,
  Shield,
  Smartphone,
  ShieldCheck,
  ArrowRight,
  Mail,
  CheckCircle2,
  Lock,
  Copy,
  Check,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const TRUST_ITEMS = [
  { icon: Zap, label: "Instant Setup", desc: "Ready in seconds" },
  { icon: Shield, label: "Private & Secure", desc: "Your data protected" },
  { icon: Smartphone, label: "Mobile Ready", desc: "Access anywhere" },
  { icon: ShieldCheck, label: "Spam Protection", desc: "Advanced filtering" },
];

const HeroSection2 = () => {
  const [handle, setHandle] = useState("john.smith");
  const [copied, setCopied] = useState(false);

  const cleanHandle = handle.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "") || "john.smith";
  const fullEmail = `${cleanHandle}@ourmail.com`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(fullEmail).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <section className="relative border-b border-black/[0.06] bg-white dark:border-white/[0.06] dark:bg-[#0d0d11]">
      {/* Upstream horizontal hairline trust strip */}
      <div className="border-b border-black/[0.06] bg-[#f4f1f2]/55 dark:border-white/[0.06] dark:bg-[#0f0f14]">
        <div className="mx-auto grid max-w-[1200px] grid-cols-2 divide-x divide-black/[0.06] md:grid-cols-4 dark:divide-white/[0.06]">
          {TRUST_ITEMS.map(({ icon: Icon, label, desc }) => (
            <div
              key={label}
              className="flex items-center gap-3 px-4 py-5 sm:px-6 lg:justify-center"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/[0.07] bg-white text-[#0f0f10] dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#e5e3ea]">
                <Icon className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div className="min-w-0 text-left">
                <h3 className="truncate text-[13px] font-medium text-[#0f0f10] dark:text-white">
                  {label}
                </h3>
                <p className="truncate text-[11px] font-normal text-[#827e85] dark:text-[#8d8a93]">
                  {desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Upstream "Focus on what matters most" 2-column split showcase */}
      <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 md:py-28 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="lg:col-span-6"
          >
            <h2 className="text-4xl font-semibold leading-[1.06] tracking-[-0.04em] text-[#0f0f10] sm:text-5xl dark:text-[#f5f4f6]">
              Your Email, Your Way
            </h2>
            <p className="mt-2 text-2xl font-normal tracking-[-0.025em] text-[#827e85] sm:text-3xl dark:text-[#7c7983]">
              — No Domain Needed
            </p>

            <p className="mt-6 text-lg font-normal leading-relaxed text-[#3d3a40] dark:text-[#d0ced5]">
              Create a custom address instantly and start sending today.
            </p>
            <p className="mt-3 max-w-lg text-[15px] font-normal leading-relaxed text-[#5f5d60] dark:text-[#9c9aa2]">
              No domain? No problem. Pick any name you like, and we&apos;ll handle the
              delivery.{" "}
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                Fast. Reliable. Private.
              </span>
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/v2"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0f0f10] px-6 text-sm font-medium text-white transition-all hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
              >
                <span>Create Your Email Now</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex h-11 items-center justify-center rounded-full border border-black/[0.12] bg-white px-6 text-sm font-medium text-[#0f0f10] transition-colors hover:border-black/25 hover:bg-[#f4f1f2] dark:border-white/[0.14] dark:bg-[#131318] dark:text-[#f5f4f6] dark:hover:border-white/25 dark:hover:bg-[#1b1b23]"
              >
                View Plans
              </Link>
            </div>
          </motion.div>

          {/* Right Revamped Interactive Custom Email Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.55, delay: 0.08, ease: "easeOut" }}
            className="lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-3xl border border-black/[0.08] bg-[#f4f1f2] p-5 sm:p-8 dark:border-white/[0.08] dark:bg-[#121218]">
              {/* Subtle architectural grid + ambient pastel/twilight glow */}
              <div
                aria-hidden="true"
                className="landing-grid-bg landing-grid-mask-soft pointer-events-none absolute inset-0"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald-400/20 blur-3xl dark:bg-emerald-500/15"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-[#6d55c7]/15 blur-3xl dark:bg-[#9580ff]/15"
              />

              {/* Elevated Main Card */}
              <div className="ld-shadow-elevated relative overflow-hidden rounded-2xl border border-black/[0.09] bg-white dark:border-white/[0.1] dark:bg-[#16161f]">
                {/* Top Card Chrome */}
                <div className="flex items-center justify-between border-b border-black/[0.06] bg-[#fafafa] px-5 py-3.5 dark:border-white/[0.07] dark:bg-[#1a1a24]">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/[0.07] bg-white text-[#0f0f10] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#f5f4f6]">
                      <Mail className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5f5d60] dark:text-[#a2a0a6]">
                      Your custom email
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/12 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Available
                  </span>
                </div>

                <div className="space-y-5 p-5 sm:p-6">
                  {/* Interactive Handle Input */}
                  <div>
                    <div className="flex items-stretch overflow-hidden rounded-xl border border-black/[0.1] bg-[#fafafa] transition-colors focus-within:border-emerald-500/70 focus-within:ring-2 focus-within:ring-emerald-500/15 dark:border-white/[0.12] dark:bg-[#0e0e14] dark:focus-within:border-emerald-400/60 dark:focus-within:ring-emerald-400/15">
                      <input
                        type="text"
                        value={handle}
                        onChange={(e) => setHandle(e.target.value)}
                        placeholder="john.smith"
                        aria-label="Choose custom email handle"
                        className="min-w-0 flex-1 bg-transparent px-4 py-3 font-mono text-sm font-medium text-[#0f0f10] outline-none placeholder:text-[#827e85] sm:text-[15px] dark:text-white"
                      />
                      <span className="flex shrink-0 items-center border-l border-black/[0.08] bg-[#f4f1f2] px-3.5 font-mono text-xs font-medium text-[#5f5d60] sm:text-[13.5px] dark:border-white/[0.08] dark:bg-[#171721] dark:text-[#b2b0b8]">
                        @ourmail.com
                      </span>
                    </div>

                    {/* Preview Output & Copy Action */}
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-black/[0.06] bg-[#fafafa] px-3.5 py-2.5 dark:border-white/[0.07] dark:bg-[#101017]">
                      <div className="flex min-w-0 items-center gap-2 text-xs">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="truncate font-mono text-[#2c2a2f] dark:text-[#e2e0e6]">
                          {fullEmail}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopy}
                        aria-label="Copy preview email address"
                        className={cn(
                          "inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 text-[10.5px] font-medium transition-colors",
                          copied
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "border-black/[0.08] bg-white text-[#5f5d60] hover:text-[#0f0f10] dark:border-white/[0.1] dark:bg-[#1a1a24] dark:text-[#a2a0a6] dark:hover:text-white"
                        )}
                      >
                        {copied ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Two Status Feature Tiles */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="flex items-start gap-3 rounded-xl border border-black/[0.06] bg-[#fafafa] p-3.5 transition-colors hover:border-black/[0.12] dark:border-white/[0.07] dark:bg-[#101017] dark:hover:border-white/[0.14]">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                        <Zap className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-[#0f0f10] dark:text-white">
                          Instant Setup
                        </div>
                        <div className="text-[11px] font-normal text-[#827e85] dark:text-[#8d8a93]">
                          Ready in seconds
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 rounded-xl border border-black/[0.06] bg-[#fafafa] p-3.5 transition-colors hover:border-black/[0.12] dark:border-white/[0.07] dark:bg-[#101017] dark:hover:border-white/[0.14]">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#6d55c7]/12 text-[#6d55c7] dark:bg-[#9580ff]/15 dark:text-[#b2a1ff]">
                        <Lock className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-[#0f0f10] dark:text-white">
                          Private &amp; Secure
                        </div>
                        <div className="text-[11px] font-normal text-[#827e85] dark:text-[#8d8a93]">
                          Your data protected
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection2;
