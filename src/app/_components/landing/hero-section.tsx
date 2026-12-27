"use client";

import { motion } from "framer-motion";
import { ArrowRight, Download, Smartphone } from "lucide-react";
import Link from "next/link";
import { ANDROID_APP_URL, DESKTOP_RELEASE_URL, WINDOWS_APP_URL } from "@/constants/desktop";
import { PixelMosaic } from "./pixel-mosaic";
import { AppMockupCarousel } from "./app-mockup-carousel";

export const HeroSection = () => {
    return (
        <section className="relative overflow-hidden border-b border-black/[0.06] bg-[#fafafa] dark:border-white/[0.06] dark:bg-[#0a0a0c]">
            {/* Upstream architectural graph grid background */}
            <div
                aria-hidden="true"
                className="landing-grid-bg landing-grid-mask-hero pointer-events-none absolute inset-0"
            />

            {/* Top soft pastel/twilight mosaic dusting */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-50"
            >
                <PixelMosaic variant="top" className="h-full w-full px-1" />
                <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#fafafa] dark:to-[#0a0a0c]" />
            </div>

            <div className="relative z-10 mx-auto max-w-[1200px] px-4 pb-16 pt-16 text-center sm:px-6 sm:pt-20 md:pb-24 md:pt-24 lg:px-8">
                <motion.h1
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    className="mx-auto max-w-4xl text-4xl font-semibold leading-[1.03] tracking-[-0.045em] text-[#0f0f10] sm:text-6xl lg:text-[72px] dark:text-[#f5f4f6]"
                >
                    A powerful solution for mail management
                </motion.h1>

                <motion.p
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.1, ease: "easeOut" }}
                    className="mx-auto mt-6 max-w-2xl text-base font-normal leading-relaxed text-[#5f5d60] sm:text-lg dark:text-[#a2a0a6]"
                >
                    Custom domains, mail, calendar, contacts, files, Workspace chat, and meetings — all in one place.
                </motion.p>

                <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.18, ease: "easeOut" }}
                    className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap"
                >
                    <Link
                        href="/h-panel"
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0f0f10] px-6 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#26262a] sm:w-auto dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
                    >
                        <span>Dashboard</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                    </Link>

                    <Link
                        href="/v2"
                        className="inline-flex h-11 w-full items-center justify-center rounded-full border border-black/[0.12] bg-white px-6 text-sm font-medium text-[#0f0f10] transition-colors hover:border-black/25 hover:bg-[#f4f1f2] sm:w-auto dark:border-white/[0.14] dark:bg-[#131318] dark:text-[#f5f4f6] dark:hover:border-white/25 dark:hover:bg-[#1b1b23]"
                    >
                        Mailbox
                    </Link>

                    <a
                        href={WINDOWS_APP_URL}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-black/[0.12] bg-white px-5 text-sm font-medium text-[#0f0f10] transition-colors hover:border-black/25 hover:bg-[#f4f1f2] sm:w-auto dark:border-white/[0.14] dark:bg-[#131318] dark:text-[#f5f4f6] dark:hover:border-white/25 dark:hover:bg-[#1b1b23]"
                    >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download Windows app</span>
                    </a>

                    <a
                        href={ANDROID_APP_URL}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-black/[0.12] bg-white px-5 text-sm font-medium text-[#0f0f10] transition-colors hover:border-black/25 hover:bg-[#f4f1f2] sm:w-auto dark:border-white/[0.14] dark:bg-[#131318] dark:text-[#f5f4f6] dark:hover:border-white/25 dark:hover:bg-[#1b1b23]"
                    >
                        <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download Android app</span>
                    </a>
                </motion.div>

                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.45, delay: 0.25 }}
                    className="mt-4 text-xs font-normal text-[#827e85] dark:text-[#86838d]"
                >
                    Windows 10 and 11 (64-bit): run setup.exe; if Windows shows a warning, choose More info, then Run anyway. Android 8 or later: open the APK and allow your browser to install apps.{" "}
                    <a
                        href={DESKTOP_RELEASE_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#5f5d60] underline decoration-black/20 underline-offset-4 transition-colors hover:text-[#0f0f10] hover:decoration-[#0f0f10] dark:text-[#b4b1ba] dark:decoration-white/25 dark:hover:text-white dark:hover:decoration-white"
                    >
                        Release notes
                    </a>
                </motion.p>

                {/* Interactive product showcase resting on Upstream mosaic glow */}
                <motion.div
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.28, ease: "easeOut" }}
                    className="relative mt-14 md:mt-16"
                >
                    {/* Pixel-mosaic halo around the lower edges of the app window */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-x-8 -bottom-10 -top-8 hidden sm:block"
                    >
                        <div className="relative h-full w-full overflow-hidden rounded-3xl">
                            <PixelMosaic variant="hero" className="h-full w-full p-2" />
                            <div className="absolute inset-0 bg-gradient-to-b from-[#fafafa] via-transparent to-[#fafafa] dark:from-[#0a0a0c] dark:via-transparent dark:to-[#0a0a0c]" />
                        </div>
                    </div>

                    <AppMockupCarousel />
                </motion.div>
            </div>
        </section>
    );
};
