"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, ShieldCheck, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DesktopShell,
  MOCKUP_TABS,
  type MockupSlideId,
} from "./mockups/desktop-shell";
import { SlideDesktopInbox } from "./mockups/slide-desktop-inbox";
import { SlideCalendar } from "./mockups/slide-calendar";
import { SlideMeet } from "./mockups/slide-meet";
import { SlideCall } from "./mockups/slide-call";
import { SlideWorkspace } from "./mockups/slide-workspace";
import { SlideContacts } from "./mockups/slide-contacts";

export function AppMockupCarousel() {
  const [activeId, setActiveId] = useState<MockupSlideId>("mail");
  const [direction, setDirection] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);

  const activeIndex = MOCKUP_TABS.findIndex((t) => t.id === activeId);

  const goTo = (nextId: MockupSlideId) => {
    const nextIdx = MOCKUP_TABS.findIndex((t) => t.id === nextId);
    if (nextIdx === activeIndex) return;
    setDirection(nextIdx > activeIndex ? 1 : -1);
    setActiveId(nextId);
  };

  const step = (delta: 1 | -1) => {
    setDirection(delta);
    const nextIdx = (activeIndex + delta + MOCKUP_TABS.length) % MOCKUP_TABS.length;
    setActiveId(MOCKUP_TABS[nextIdx].id);
  };

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveId((prev) => {
        const idx = MOCKUP_TABS.findIndex((t) => t.id === prev);
        return MOCKUP_TABS[(idx + 1) % MOCKUP_TABS.length].id;
      });
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const renderDesktopModule = () => {
    switch (activeId) {
      case "mail":
        return <SlideDesktopInbox />;
      case "calendar":
        return <SlideCalendar />;
      case "meet":
        return <SlideMeet onJoinCall={() => goTo("call")} />;
      case "workspace":
        return <SlideWorkspace />;
      case "contacts":
        return <SlideContacts />;
      default:
        return <SlideDesktopInbox />;
    }
  };

  return (
    <div
      className="relative mx-auto w-full max-w-[1080px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
    >
      {/* Top Carousel Switcher Pill Strip */}
      <div className="mb-4 flex flex-wrap items-center justify-center gap-1">
        <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-black/[0.08] bg-white/90 p-1 shadow-sm backdrop-blur-md dark:border-white/[0.1] dark:bg-[#131318]/90">
          {MOCKUP_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeId;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => goTo(tab.id)}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "text-white dark:text-[#0a0a0c]"
                    : "text-[#5f5d60] hover:text-[#0f0f10] dark:text-[#a2a0a6] dark:hover:text-white"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="mockup-carousel-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-full bg-[#0f0f10] dark:bg-[#f5f4f6]"
                  />
                )}
                <Icon className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Upstream-style floating annotation pills on wide desktop */}
      <motion.div
        initial={{ opacity: 0, x: -16, y: 8 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.55, delay: 0.35, ease: "easeOut" }}
        className="pointer-events-none absolute -left-7 top-32 z-20 hidden xl:flex items-center gap-2.5 rounded-2xl border border-black/[0.08] bg-white/95 px-3.5 py-2.5 text-left shadow-[0_14px_34px_-14px_rgba(15,15,16,0.18)] backdrop-blur-md dark:border-white/[0.12] dark:bg-[#17171f]/95 dark:shadow-[0_16px_38px_-14px_rgba(0,0,0,0.85)]"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
          <ShieldCheck className="h-3.5 w-3.5" />
        </span>
        <div>
          <div className="text-[11px] font-semibold text-[#0f0f10] dark:text-white">
            Custom domains
          </div>
          <div className="text-[10px] font-normal text-[#827e85] dark:text-[#9c9aa2]">
            SPF · DKIM · DMARC verified
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: 16, y: -8 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.55, delay: 0.45, ease: "easeOut" }}
        className="pointer-events-none absolute -right-6 bottom-20 z-20 hidden xl:flex items-center gap-2.5 rounded-2xl border border-black/[0.08] bg-white/95 px-3.5 py-2.5 text-left shadow-[0_14px_34px_-14px_rgba(15,15,16,0.18)] backdrop-blur-md dark:border-white/[0.12] dark:bg-[#17171f]/95 dark:shadow-[0_16px_38px_-14px_rgba(0,0,0,0.85)]"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#6d55c7]/12 text-[#6d55c7] dark:bg-[#9580ff]/15 dark:text-[#b2a1ff]">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
        <div>
          <div className="text-[11px] font-semibold text-[#0f0f10] dark:text-white">
            AirSend Desktop v2.12.1
          </div>
          <div className="text-[10px] font-normal text-[#827e85] dark:text-[#9c9aa2]">
            Mail · Calendar · Meet · Chat
          </div>
        </div>
      </motion.div>

      {/* Main Carousel Viewport: full-bleed for Live Call, shared DesktopShell for others */}
      <div className="relative">
        <AnimatePresence mode="wait" custom={direction}>
          {activeId === "call" ? (
            <motion.div
              key="call-fullbleed"
              custom={direction}
              initial={{ opacity: 0, x: direction * 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -20 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              <SlideCall />
            </motion.div>
          ) : (
            <motion.div
              key="desktop-framed"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <DesktopShell activeId={activeId} onSelect={goTo}>
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.div
                    key={activeId}
                    custom={direction}
                    initial={{ opacity: 0, x: direction * 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: direction * -20 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="flex min-h-0 min-w-0 flex-1"
                  >
                    {renderDesktopModule()}
                  </motion.div>
                </AnimatePresence>
              </DesktopShell>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Carousel Prev / Next Controls */}
        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous mockup"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.1] bg-white text-[#0f0f10] transition-colors hover:bg-[#f4f1f2] dark:border-white/[0.12] dark:bg-[#14141b] dark:text-[#f5f4f6] dark:hover:bg-[#1e1e28]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-1.5">
            {MOCKUP_TABS.map((tab) => {
              const isActive = tab.id === activeId;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => goTo(tab.id)}
                  aria-label={`View ${tab.label}`}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    isActive
                      ? "w-6 bg-[#0f0f10] dark:bg-[#f5f4f6]"
                      : "w-1.5 bg-black/20 hover:bg-black/40 dark:bg-white/25 dark:hover:bg-white/45"
                  )}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next mockup"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/[0.1] bg-white text-[#0f0f10] transition-colors hover:bg-[#f4f1f2] dark:border-white/[0.12] dark:bg-[#14141b] dark:text-[#f5f4f6] dark:hover:bg-[#1e1e28]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
