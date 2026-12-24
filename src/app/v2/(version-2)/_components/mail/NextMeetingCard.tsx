"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, Video } from "lucide-react";

import { cn } from "@/lib/utils";
import { useFeatureAccess } from "@/hooks/use-feature-access";
import { findMeetingLink } from "@/lib/calendar/meeting-link";
import { useCalDevStore } from "@/app/v2/(version-2)/(home)/calender/_lib/caldev-store";
import { useUpcomingEvents } from "@/app/v2/(version-2)/(home)/calender/_lib/use-upcoming-events";
import { useCalendarContext } from "@/app/v2/(version-2)/(home)/calender/_components/event-calendar/calendar-context";

/** Only an event that is on now or starts within this window is shown. */
const WINDOW_MS = 24 * 60 * 60_000;
/** The relative time ("in 15 min") moves on this often. */
const CLOCK_MS = 60_000;
/** While the live stream is down, the calendar's event delta is fetched at most this often. */
const DATA_REFRESH_MS = 5 * 60_000;

const timeFmt = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** "now", "in 15 min", "in 2 h", "in 3 h 20 min" */
function relativeLabel(start: Date, end: Date, now: Date): string {
  if (start <= now && end >= now) return "now";
  const mins = Math.max(1, Math.round((start.getTime() - now.getTime()) / 60_000));
  if (mins < 60) return `in ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `in ${h} h ${m} min` : `in ${h} h`;
}

function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * The next calendar event that is on now or starts within 24 hours: title, relative time, Join when it
 * has a meeting link, and a click opens the calendar at its day. Reads the CalDev store, which the app
 * layout restores from the shared cache at start and keeps live (SSE), so it makes no request of its
 * own; only while the stream is down does it ask for the event delta every few minutes. Hidden when the
 * calendar is off or nothing is coming up.
 */
export function NextMeetingCard({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  const { canAccessCalendar } = useFeatureAccess();
  const calendars = useCalDevStore((s) => s.calendars);
  const upcoming = useUpcomingEvents({ limit: 1, horizonDays: 2 });
  const { setCurrentDate } = useCalendarContext();
  const now = useNow(CLOCK_MS);

  useEffect(() => {
    if (!canAccessCalendar) return;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const st = useCalDevStore.getState();
      if (st.accountId && !st.liveConnected) st.syncEventChanges(DATA_REFRESH_MS).catch(() => undefined);
    }, DATA_REFRESH_MS);
    return () => clearInterval(id);
  }, [canAccessCalendar]);

  const event = upcoming[0];
  const meeting = useMemo(() => (event ? findMeetingLink(event.location, event.description) : null), [event]);

  if (!canAccessCalendar || !event) return null;
  if (event.end < now || event.start.getTime() - now.getTime() > WINDOW_MS) return null;

  const title = event.title || "Untitled event";
  const when = relativeLabel(event.start, event.end, now);
  const isNow = when === "now";
  const color = calendars.find((c) => c.id === event.calendarId)?.color || "#6366F1";

  return (
    <section
      aria-label="Next meeting"
      className={cn(
        "flex items-center gap-1 rounded-lg border border-border/60 bg-muted/30 p-1 dark:bg-muted/20",
        isNow && "border-emerald-500/40",
        className,
      )}
    >
      <Link
        href="/v2/calender"
        onClick={() => {
          setCurrentDate(event.start);
          onNavigate?.();
        }}
        aria-label={`Next meeting: ${title}, ${when === "now" ? "happening now" : when}. Open in calendar`}
        className="flex min-w-0 flex-1 items-start gap-2 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-accent/50"
      >
        <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <CalendarClock className="size-3 shrink-0" aria-hidden />
            Next meeting
          </span>
          <span className="block truncate text-[13px] font-medium text-foreground">{title}</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            <span className={cn(isNow && "font-medium text-emerald-600 dark:text-emerald-400")}>
              {isNow ? "Now" : when}
            </span>
            {" · "}
            {timeFmt(event.start)} – {timeFmt(event.end)}
          </span>
        </span>
      </Link>
      {meeting && (
        <a
          href={meeting.url}
          target="_blank"
          rel="noopener noreferrer"
          title={`Join on ${meeting.label}`}
          aria-label={`Join ${title} on ${meeting.label}`}
          className={cn(
            "inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors",
            isNow
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "bg-primary text-primary-foreground hover:bg-primary/90",
          )}
        >
          <Video className="size-3.5" aria-hidden />
          Join
        </a>
      )}
    </section>
  );
}
