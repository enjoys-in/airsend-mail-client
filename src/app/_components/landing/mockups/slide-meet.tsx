"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  Link2,
  Plus,
  RefreshCw,
  Video,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarFooter } from "./desktop-shell";

const UPCOMING = [
  {
    title: "Launch review",
    subtitle: "Open now",
    live: true,
  },
  {
    title: "Design review",
    subtitle: "Thu, Sep 10 at 10:00 · Starts in 1 day",
    live: false,
  },
  {
    title: "Customer call: Northwind",
    subtitle: "Fri, Sep 11 at 16:30 · Starts in 2 days",
    live: false,
  },
];

const RECENT = [
  { title: "Workspace sync", time: "Today at 09:00" },
  { title: "Beta planning", time: "Sep 8 at 15:00" },
  { title: "Interview: Noah Kim", time: "Sep 7 at 11:00" },
];

interface SlideMeetProps {
  onJoinCall?: () => void;
}

export function SlideMeet({ onJoinCall }: SlideMeetProps) {
  const [tab, setTab] = useState<"meetings" | "phone">("meetings");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState<"invite" | "link" | null>(null);
  const [cardVisible, setCardVisible] = useState(true);

  const flashCopy = (kind: "invite" | "link") => {
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1600);
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[310px_1fr] lg:grid-cols-[345px_1fr]">
      {/* Wider Meet Left Sidebar (matching meet-dark.png) */}
      <aside className="flex min-h-0 flex-col border-r border-[#e5e7eb] bg-[#f8f9fa] dark:border-[#2b2c30] dark:bg-[#1a1b1e]">
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-[#111827] dark:text-white">
              Meet
            </h3>
            <RefreshCw
              onClick={() => setCardVisible(true)}
              className="h-3.5 w-3.5 cursor-pointer text-[#6b7280] hover:text-[#111827] dark:text-[#9ca0a8] dark:hover:text-white"
            />
          </div>

          <div className="mt-3 grid grid-cols-2 rounded-lg bg-[#e5e7eb]/70 p-0.5 dark:bg-[#26272b]">
            {(["meetings", "phone"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTab(mode)}
                className={cn(
                  "h-7 rounded-md text-[12px] font-medium capitalize transition-colors",
                  tab === mode
                    ? "bg-[#1d7bf2] text-white"
                    : "text-[#4b5563] hover:text-[#111827] dark:text-[#a6a8ae] dark:hover:text-white"
                )}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCardVisible(true)}
            className="mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#1d7bf2] text-[12px] font-medium text-white hover:bg-[#176ad4]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New meeting</span>
          </button>

          <div className="mt-2.5 flex items-center gap-2">
            <div className="flex h-8 flex-1 items-center gap-2 rounded-lg border border-[#d1d5db] bg-white px-2.5 dark:border-[#34363c] dark:bg-[#1c1d20]">
              <Link2 className="h-3.5 w-3.5 shrink-0 text-[#6b7280] dark:text-[#9ca0a8]" />
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter a code or link"
                aria-label="Enter meeting code preview"
                className="w-full bg-transparent text-[11px] text-[#111827] outline-none placeholder:text-[#6b7280] dark:text-white dark:placeholder:text-[#8d9098]"
              />
            </div>
            <button
              type="button"
              onClick={onJoinCall}
              className={cn(
                "h-8 shrink-0 rounded-lg border px-3 text-[11.5px] font-medium transition-colors",
                code.trim()
                  ? "border-[#1d7bf2] bg-[#1d7bf2] text-white"
                  : "border-[#d1d5db] bg-white text-[#6b7280] dark:border-[#303237] dark:bg-[#242529] dark:text-[#8d9098]"
              )}
            >
              Join
            </button>
          </div>

          <p className="mt-1.5 text-[10.5px] text-[#6b7280] dark:text-[#8d9098]">
            Meetings open in the app.
          </p>

          {/* UPCOMING */}
          <div className="mt-4">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:text-[#7c7e84]">
              Upcoming
            </p>
            <div className="space-y-1.5">
              {UPCOMING.map((m) => (
                <div
                  key={m.title}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#e5e7eb] bg-white px-2.5 py-2 dark:border-[#2b2c30] dark:bg-[#212226]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Video
                      className={cn(
                        "h-3.5 w-3.5 shrink-0",
                        m.live
                          ? "text-[#1d7bf2] dark:text-[#60a5fa]"
                          : "text-[#6b7280] dark:text-[#8d9098]"
                      )}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[11.5px] font-semibold text-[#111827] dark:text-white">
                        {m.title}
                      </div>
                      <div
                        className={cn(
                          "truncate text-[10px]",
                          m.live
                            ? "font-medium text-[#1d7bf2] dark:text-[#60a5fa]"
                            : "text-[#6b7280] dark:text-[#8d9098]"
                        )}
                      >
                        {m.subtitle}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onJoinCall}
                    className={cn(
                      "shrink-0 rounded-md px-2.5 py-1 text-[10.5px] font-medium transition-colors",
                      m.live
                        ? "bg-[#1d7bf2] text-white hover:bg-[#176ad4]"
                        : "border border-[#d1d5db] bg-[#f8f9fa] text-[#111827] hover:bg-[#efefef] dark:border-[#35373c] dark:bg-[#27282b] dark:text-[#e9eaec]"
                    )}
                  >
                    Join
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* RECENT */}
          <div className="mt-4">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:text-[#7c7e84]">
              Recent
            </p>
            <div className="space-y-1.5">
              {RECENT.map((r) => (
                <div
                  key={r.title}
                  className="flex items-center gap-2 rounded-lg px-2 py-1 text-[11px]"
                >
                  <Video className="h-3.5 w-3.5 shrink-0 text-[#6b7280] dark:text-[#8d9098]" />
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[#111827] dark:text-[#e2e4e9]">
                      {r.title}
                    </div>
                    <div className="truncate text-[10px] text-[#6b7280] dark:text-[#8d9098]">
                      {r.time}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <SidebarFooter />
      </aside>

      {/* Main Area: Joining Info Card (exact meet-dark.png) */}
      <div className="hidden flex-col bg-[#f4f5f7] p-6 md:flex dark:bg-[#151618]">
        {cardVisible ? (
          <div className="max-w-lg rounded-2xl border border-[#e5e7eb] bg-white p-6 dark:border-[#2e3036] dark:bg-[#191a1e]">
            <h3 className="text-[16px] font-semibold tracking-[-0.02em] text-[#111827] dark:text-white">
              Here&apos;s your joining info
            </h3>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[#6b7280] dark:text-[#9ca0a8]">
              Share this link or the phone number and PIN with anyone joining this meeting.
            </p>

            <div className="mt-4 space-y-1 border-t border-[#e5e7eb] pt-4 text-[12px] dark:border-[#2b2c30]">
              <div className="font-semibold text-[#111827] dark:text-white">
                Launch review
              </div>
              <div className="text-[#6b7280] dark:text-[#9ca0a8]">
                Scheduled for Today at 14:00
              </div>
              <div className="pt-1 font-mono text-[11.5px] text-[#1d7bf2] dark:text-[#60a5fa]">
                https://meet.airsend.in/meet/spring-launch
              </div>
              <div className="pt-1 text-[11.5px] text-[#4b5563] dark:text-[#b4b6bd]">
                Dial-in: +1 555 0142 &nbsp;·&nbsp; PIN: 482 913#
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => flashCopy("invite")}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1d7bf2] px-3 text-[11.5px] font-medium text-white hover:bg-[#176ad4]"
              >
                {copied === "invite" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied === "invite" ? "Copied" : "Copy invitation"}</span>
              </button>
              <button
                type="button"
                onClick={() => flashCopy("link")}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d1d5db] bg-[#f8f9fa] px-3 text-[11.5px] font-medium text-[#111827] dark:border-[#35373c] dark:bg-[#27282b] dark:text-[#e9eaec]"
              >
                {copied === "link" ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                <span>{copied === "link" ? "Copied" : "Copy link"}</span>
              </button>
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d1d5db] bg-[#f8f9fa] px-3 text-[11.5px] font-medium text-[#111827] dark:border-[#35373c] dark:bg-[#27282b] dark:text-[#e9eaec]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Save .ics</span>
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onJoinCall}
                className="inline-flex h-8 items-center rounded-lg border border-[#d1d5db] bg-[#f8f9fa] px-3.5 text-[11.5px] font-medium text-[#111827] hover:bg-[#efefef] dark:border-[#35373c] dark:bg-[#27282b] dark:text-[#e9eaec]"
              >
                Join now
              </button>
              <button
                type="button"
                onClick={() => setCardVisible(false)}
                className="inline-flex h-8 items-center rounded-lg border border-[#d1d5db] bg-[#f8f9fa] px-3.5 text-[11.5px] font-medium text-[#111827] hover:bg-[#efefef] dark:border-[#35373c] dark:bg-[#27282b] dark:text-[#e9eaec]"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[#e8f1fd] text-[#1d7bf2] dark:bg-[#1d314d] dark:text-[#60a5fa]">
              <Video className="h-8 w-8" strokeWidth={1.6} />
            </div>
            <h3 className="mt-5 text-[20px] font-semibold tracking-[-0.025em] text-[#111827] dark:text-white">
              AirSend Meet
            </h3>
            <p className="mt-2 max-w-md text-[13px] text-[#6b7280] dark:text-[#9ca0a8]">
              Start a meeting now, make one to share for later, schedule one, or join one with its code or link.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
