"use client";

import { useState } from "react";
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  PanelLeftClose,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarFooter } from "./desktop-shell";

const DAYS = [
  { short: "MON", num: 7 },
  { short: "TUE", num: 8 },
  { short: "WED", num: 9, active: true },
  { short: "THU", num: 10 },
  { short: "FRI", num: 11 },
  { short: "SAT", num: 12 },
  { short: "SUN", num: 13 },
];

const HOURS = ["8 AM", "9 AM", "10 AM", "11 AM", "12 PM", "1 PM", "2 PM", "3 PM", "4 PM"];

const MINI_WEEKS = [
  [31, 1, 2, 3, 4, 5, 6],
  [7, 8, 9, 10, 11, 12, 13],
  [14, 15, 16, 17, 18, 19, 20],
  [21, 22, 23, 24, 25, 26, 27],
  [28, 29, 30, 1, 2, 3, 4],
];

const EVENT_DOTS = new Set([7, 8, 9, 10, 11]);

type Tone = "blue" | "purple" | "orange" | "green";

interface CalEvent {
  day: number; // 0=Mon..6=Sun
  start: number; // offset from 8 AM in hours
  duration: number;
  title: string;
  time?: string;
  tone: Tone;
}

const TONE_CLASS: Record<Tone, string> = {
  blue: "border-[#3b82f6] bg-[#dbeafe] text-[#1e3a8a] dark:bg-[#1a2d45] dark:text-white",
  purple: "border-[#8b5cf6] bg-[#ede9fe] text-[#4c1d95] dark:bg-[#2c2042] dark:text-white",
  orange: "border-[#d97706] bg-[#ffedd5] text-[#7c2d12] dark:bg-[#3b2516] dark:text-white",
  green: "border-[#10b981] bg-[#d1fae5] text-[#064e3b] dark:bg-[#163329] dark:text-white",
};

const EVENTS: CalEvent[] = [
  { day: 0, start: 1, duration: 1, title: "Workspace sync", time: "9:00–10:00", tone: "blue" },
  { day: 0, start: 5.5, duration: 1, title: "Lunch with Maya", time: "1:30–2:30", tone: "green" },
  { day: 1, start: 2, duration: 1.5, title: "Beta planning", time: "10:00–11:30", tone: "purple" },
  { day: 1, start: 6, duration: 1, title: "Support handover", time: "2:00–3:00", tone: "orange" },
  { day: 2, start: 1.5, duration: 1, title: "Design review", time: "9:30–10:30", tone: "blue" },
  { day: 2, start: 6, duration: 1.5, title: "Launch review", time: "2:00–3:30", tone: "blue" },
  { day: 3, start: 2, duration: 0.65, title: "Team standup", tone: "purple" },
  { day: 3, start: 3, duration: 1.5, title: "Pricing workshop", time: "11:00–12:30", tone: "orange" },
  { day: 3, start: 7, duration: 1, title: "Interview: Noah", time: "3:00–4:00", tone: "green" },
  { day: 4, start: 1.5, duration: 1, title: "Release notes", time: "9:30–10:30", tone: "purple" },
  { day: 4, start: 6, duration: 1, title: "Customer call", time: "2:00–3:00", tone: "green" },
];

export function SlideCalendar() {
  const [view, setView] = useState<"Day" | "Week" | "Month" | "Agenda">("Week");
  const ROW_H = 44;

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[206px_1fr]">
      {/* Mini-Month + Calendars Sidebar */}
      <aside className="hidden min-h-0 flex-col border-r border-[#e5e7eb] bg-[#f8f9fa] md:flex dark:border-[#2b2c30] dark:bg-[#1a1b1e]">
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <button
            type="button"
            className="mb-4 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#1d7bf2] text-[12px] font-medium text-white hover:bg-[#176ad4]"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>New event</span>
          </button>

          {/* Mini Month Picker */}
          <div className="mb-4">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[11.5px] font-semibold text-[#111827] dark:text-white">
                September 2026
              </span>
              <div className="flex items-center gap-1 text-[#6b7280] dark:text-[#9ca0a8]">
                <ChevronLeft className="h-3.5 w-3.5" />
                <ChevronRight className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="grid grid-cols-7 gap-y-1 text-center text-[9.5px] font-medium text-[#6b7280] dark:text-[#7c7e84]">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>
            <div className="mt-1 space-y-0.5 text-center text-[10px]">
              {MINI_WEEKS.map((wk, wi) => (
                <div key={wi} className="grid grid-cols-7 gap-y-0.5">
                  {wk.map((day, di) => {
                    const out = (wi === 0 && day > 20) || (wi === 4 && day < 10);
                    const selected = !out && day === 9;
                    const hasDot = !out && EVENT_DOTS.has(day);
                    return (
                      <div key={di} className="flex flex-col items-center">
                        <span
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-full",
                            selected
                              ? "bg-[#1d7bf2] font-semibold text-white"
                              : out
                                ? "text-[#9ca3af] dark:text-[#55575f]"
                                : "text-[#374151] dark:text-[#d5d7dc]"
                          )}
                        >
                          {day}
                        </span>
                        <span
                          className={cn(
                            "h-0.5 w-0.5 rounded-full",
                            hasDot
                              ? selected
                                ? "bg-white/80"
                                : "bg-[#1d7bf2] dark:bg-[#60a5fa]"
                              : "bg-transparent"
                          )}
                        />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* My Calendars */}
          <div className="border-t border-[#e5e7eb] pt-3 dark:border-[#2b2c30]">
            <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6b7280] dark:text-[#7c7e84]">
              My calendars
            </p>
            <div className="space-y-2.5 text-[11px]">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#10b981] text-[8px] font-semibold text-white">
                    AS
                  </span>
                  <span className="truncate font-medium text-[#111827] dark:text-[#e9eaec]">
                    AirSend
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 pl-5 text-[#374151] dark:text-[#c7c9cf]">
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded bg-[#2563eb] text-white">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                  <span>Work</span>
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#dc2626] text-[8px] font-semibold text-white">
                    SU
                  </span>
                  <span className="truncate font-medium text-[#111827] dark:text-[#e9eaec]">
                    AirSend Support
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 pl-5 text-[#374151] dark:text-[#c7c9cf]">
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded bg-[#7c3aed] text-white">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                  <span>Support</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <SidebarFooter />
      </aside>

      {/* Weekly Calendar Grid */}
      <div className="flex min-h-0 flex-col bg-white dark:bg-[#151618]">
        {/* Toolbar */}
        <div className="flex h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#f8f9fa] px-3 dark:border-[#2b2c30] dark:bg-[#18191c]">
          <div className="flex items-center gap-2">
            <PanelLeftClose className="h-3.5 w-3.5 text-[#6b7280] dark:text-[#9ca0a8]" />
            <span className="text-[13px] font-semibold text-[#111827] dark:text-white">
              Sep 7 – 13, 2026
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-[10.5px] text-[#6b7280] sm:inline dark:text-[#8d9098]">
              W37
            </span>
            <div className="flex items-center gap-0.5 text-[#6b7280] dark:text-[#9ca0a8]">
              <ChevronLeft className="h-3.5 w-3.5" />
              <ChevronRight className="h-3.5 w-3.5" />
            </div>
            <div className="hidden rounded-md border border-[#d1d5db] bg-[#f1f2f4] p-0.5 text-[10.5px] sm:flex dark:border-[#34363c] dark:bg-[#232428]">
              {(["Day", "Week", "Month", "Agenda"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={cn(
                    "rounded px-2 py-0.5 font-medium transition-colors",
                    view === v
                      ? "bg-white text-[#111827] shadow-sm dark:bg-[#323439] dark:text-white"
                      : "text-[#6b7280] dark:text-[#9ca0a8]"
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
            <span className="rounded-md border border-[#d1d5db] bg-white px-2 py-0.5 text-[10.5px] font-medium text-[#111827] dark:border-[#3a3c42] dark:bg-[#1f2024] dark:text-[#e9eaec]">
              Today
            </span>
          </div>
        </div>

        {/* Scrollable 7-day Week Matrix */}
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="min-w-[580px]">
            {/* Day Header Row */}
            <div className="sticky top-0 z-10 grid grid-cols-[48px_repeat(7,1fr)] border-b border-[#e5e7eb] bg-[#f8f9fa] dark:border-[#27282c] dark:bg-[#18191c]">
              <div className="flex items-center justify-center text-[8.5px] font-medium text-[#6b7280] dark:text-[#7c7e84]">
                LOCAL
              </div>
              {DAYS.map((d) => (
                <div
                  key={d.short}
                  className={cn(
                    "border-l border-[#e5e7eb] py-1.5 text-center dark:border-[#232428]",
                    d.active && "bg-[#e8f1fd] dark:bg-[#1d2f47]"
                  )}
                >
                  <div
                    className={cn(
                      "text-[9px] font-semibold tracking-wider",
                      d.active ? "text-[#1d7bf2] dark:text-[#60a5fa]" : "text-[#6b7280] dark:text-[#8d9098]"
                    )}
                  >
                    {d.short}
                  </div>
                  <div
                    className={cn(
                      "text-[13px] font-semibold",
                      d.active ? "text-[#1d7bf2] dark:text-white" : "text-[#111827] dark:text-[#e9eaec]"
                    )}
                  >
                    {d.num}
                  </div>
                </div>
              ))}
            </div>

            {/* All-Day Strip */}
            <div className="grid grid-cols-[48px_repeat(7,1fr)] border-b border-[#e5e7eb] bg-[#fafafa] py-1 dark:border-[#27282c] dark:bg-[#16171a]">
              <div className="flex items-center justify-center text-[8px] font-medium text-[#6b7280] dark:text-[#7c7e84]">
                ALL DAY
              </div>
              <div className="col-span-7 grid grid-cols-7 gap-1 px-1">
                <div className="col-span-1 rounded border border-[#d97706] bg-[#ffedd5] px-1.5 py-0.5 text-[9.5px] font-medium text-[#7c2d12] dark:bg-[#3d2817] dark:text-[#fdba74]">
                  Product launch
                </div>
                <div className="col-span-1" />
                <div className="col-span-3 rounded border border-[#8b5cf6] bg-[#ede9fe] px-1.5 py-0.5 text-[9.5px] font-medium text-[#4c1d95] dark:bg-[#2c2042] dark:text-[#c4b5fd]">
                  Design sprint
                </div>
              </div>
            </div>

            {/* Time Grid */}
            <div
              className="relative grid grid-cols-[48px_repeat(7,1fr)]"
              style={{ height: `${HOURS.length * ROW_H}px` }}
            >
              {/* Hour Labels */}
              <div className="flex flex-col border-r border-[#e5e7eb] dark:border-[#232428]">
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="pr-1.5 pt-0.5 text-right text-[9px] text-[#6b7280] dark:text-[#7c7e84]"
                    style={{ height: `${ROW_H}px` }}
                  >
                    {h}
                  </div>
                ))}
              </div>

              {/* Day Columns + Positioned Events */}
              {DAYS.map((d, di) => (
                <div
                  key={d.short}
                  className={cn(
                    "relative border-l border-[#e5e7eb] dark:border-[#232428]",
                    d.active && "bg-[#e8f1fd]/35 dark:bg-[#1d2f47]/20"
                  )}
                >
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className="border-b border-[#f0f1f3] dark:border-[#232428]"
                      style={{ height: `${ROW_H}px` }}
                    />
                  ))}
                  {EVENTS.filter((e) => e.day === di).map((ev) => (
                    <div
                      key={ev.title}
                      className={cn(
                        "absolute inset-x-0.5 overflow-hidden rounded-md border px-1.5 py-1 text-left",
                        TONE_CLASS[ev.tone]
                      )}
                      style={{
                        top: `${ev.start * ROW_H + 1}px`,
                        height: `${Math.max(ev.duration * ROW_H - 2, 22)}px`,
                      }}
                    >
                      <div className="truncate text-[9.5px] font-semibold leading-tight">
                        {ev.title}
                      </div>
                      {ev.time && (
                        <div className="truncate text-[8.5px] opacity-80">
                          {ev.time}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
