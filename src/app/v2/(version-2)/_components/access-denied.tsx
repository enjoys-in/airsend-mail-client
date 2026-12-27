"use client"

import Link from "next/link"
import { ArrowLeft, ShieldAlert } from "lucide-react"
import { AirsendLogo } from "@/components/shared/airsend-logo"
import { FEATURE_LABEL, type GatedFeature } from "@/lib/feature-gate"

/** Shown instead of a gated page when the profile (`/me`) has no scope for the feature. */
export function AccessDenied({ feature }: { feature: GatedFeature }) {
    const label = FEATURE_LABEL[feature]
    return (
        <div
            role="alert"
            className="relative isolate flex min-h-[calc(100svh-3.5rem)] w-full items-center justify-center overflow-hidden bg-[#fafafa] p-4 text-[#0f0f10] dark:bg-[#09090d] dark:text-[#f5f4f6] sm:p-8 md:min-h-[calc(100svh-3rem)]"
        >
            {/* Subtle architectural grid & ambient radial glows */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
                <div
                    className="absolute inset-0 opacity-60 dark:opacity-40"
                    style={{
                        backgroundImage:
                            "linear-gradient(to right, rgba(120,120,140,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(120,120,140,0.09) 1px, transparent 1px)",
                        backgroundSize: "48px 48px",
                        WebkitMaskImage:
                            "radial-gradient(ellipse 75% 70% at 50% 45%, #000 25%, transparent 100%)",
                        maskImage:
                            "radial-gradient(ellipse 75% 70% at 50% 45%, #000 25%, transparent 100%)",
                    }}
                />
                <div
                    className="absolute inset-0 opacity-70 dark:opacity-100"
                    style={{
                        backgroundImage:
                            "radial-gradient(ellipse 46% 42% at 22% 24%, rgba(109,85,199,0.22), transparent 70%), radial-gradient(ellipse 42% 38% at 78% 22%, rgba(240,100,94,0.18), transparent 70%), radial-gradient(ellipse 46% 42% at 72% 80%, rgba(59,130,246,0.14), transparent 70%)",
                    }}
                />
            </div>

            <div className="w-full max-w-[460px] overflow-hidden rounded-3xl border border-black/[0.085] bg-white/[0.92] shadow-[0_2px_10px_rgba(15,15,16,0.04),0_28px_72px_-28px_rgba(15,15,16,0.18)] backdrop-blur-xl dark:border-white/[0.1] dark:bg-[#111117]/90 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.04)_inset,0_32px_84px_-26px_rgba(0,0,0,0.9)]">
                {/* Slim Header */}
                <div className="flex items-center justify-between border-b border-black/[0.07] px-6 py-4 dark:border-white/[0.08]">
                    <AirsendLogo size="sm" />
                    <span className="rounded-full border border-red-600/20 bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-700 dark:border-red-400/25 dark:bg-red-500/15 dark:text-red-300">
                        403 · Restricted
                    </span>
                </div>

                {/* Body */}
                <div className="flex flex-col items-center gap-4 px-6 py-8 text-center sm:px-8">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-red-600/20 bg-red-500/10 text-red-700 dark:border-red-400/25 dark:bg-red-500/15 dark:text-red-300">
                        <ShieldAlert className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                    </div>
                    <div className="space-y-2">
                        <h1 className="text-[22px] font-semibold tracking-[-0.03em] text-[#0f0f10] dark:text-[#f5f4f6]">
                            Access denied
                        </h1>
                        <p className="max-w-sm text-sm font-normal leading-relaxed text-[#5f5d60] dark:text-[#a4a1ab]">
                            Your account does not have access to{" "}
                            <span className="font-medium text-[#0f0f10] dark:text-[#f5f4f6]">{label}</span>. Ask an
                            organization admin to grant you the{" "}
                            <code className="rounded-md border border-black/[0.08] bg-[#f4f2f4] px-1.5 py-0.5 font-mono text-xs text-[#0f0f10] dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#f5f4f6]">
                                {feature}
                            </code>{" "}
                            scope.
                        </p>
                    </div>
                </div>

                {/* Required scope strip */}
                <div className="flex items-center justify-between gap-4 border-t border-black/[0.07] px-6 py-3 text-xs dark:border-white/[0.08]">
                    <span className="font-medium text-[#76727a] dark:text-[#8c8894]">Required scope</span>
                    <code className="rounded-full border border-black/[0.08] bg-[#f4f2f4] px-2.5 py-0.5 font-mono text-xs font-medium text-[#0f0f10] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-[#f5f4f6]">
                        {feature}
                    </code>
                </div>

                {/* Action Footer */}
                <div className="border-t border-black/[0.07] bg-[#f4f2f4]/70 px-6 py-4 dark:border-white/[0.08] dark:bg-white/[0.025]">
                    <Link
                        href="/v2/u/mail"
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#0f0f10] text-sm font-medium text-white transition-opacity hover:opacity-90 dark:bg-[#f5f4f6] dark:text-[#0a0a0d]"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        Back to mail
                    </Link>
                </div>
            </div>
        </div>
    )
}
