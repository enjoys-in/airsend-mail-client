"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CalendarX2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { getPublicSlots, toBookingError } from "@/lib/api/booking";
import {
  addDaysToKey,
  dateKeyInTz,
  formatDayKey,
  formatTime,
  localeWeekStart,
  monthFirstKey,
  monthLabel,
  monthLastKey,
  monthOfKey,
  shiftMonth,
  todayKey,
  type MonthRef,
} from "@/lib/booking-time";
import MonthCalendar from "./month-calendar";

interface SlotPickerProps {
  slug: string;
  duration: number;
  /** The guest's time zone: days and times are shown in it */
  tz: string;
  maxDaysAhead: number;
  /** Bump to fetch the visible month again (e.g. after a 409) */
  refreshKey?: number;
  /** Label of the button on the chosen time */
  confirmLabel?: string;
  /** A start to leave out (the booking being rescheduled) */
  excludeStart?: string;
  onConfirm: (start: string) => void;
}

const sameMonth = (a: MonthRef, b: MonthRef) => a.year === b.year && a.month === b.month;

/**
 * The month calendar and the chosen day's times. Fetches the visible month only (from/to = its bookable days, at most
 * 31). Picking a time shows "Confirm" on it, as Calendly does. On phones the times stack under the calendar.
 */
function SlotPicker({ slug, duration, tz, maxDaysAhead, refreshKey = 0, confirmLabel = "Confirm", excludeStart, onConfirm }: SlotPickerProps) {
  const today = todayKey(tz);
  const lastKey = addDaysToKey(today, Math.max(0, maxDaysAhead));
  const [weekStartsOn, setWeekStartsOn] = useState(0);
  const [month, setMonth] = useState<MonthRef>(() => monthOfKey(today));
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [slotsByDay, setSlotsByDay] = useState<Map<string, string[]>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const slotsRef = useRef<HTMLDivElement>(null);
  const autoPicked = useRef(false);

  useEffect(() => setWeekStartsOn(localeWeekStart()), []);

  const from = monthFirstKey(month) < today ? today : monthFirstKey(month);
  const to = monthLastKey(month) > lastKey ? lastKey : monthLastKey(month);

  useEffect(() => {
    if (from > to) {
      setSlotsByDay(new Map());
      setLoading(false);
      setError(null);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    getPublicSlots(slug, { duration, from, to, tz }, ctrl.signal)
      .then(({ days }) => {
        // Grouped again by the guest's day, so a server that answers in another zone still lands on the right day
        const next = new Map<string, string[]>();
        for (const d of days) {
          for (const s of d.slots) {
            if (excludeStart && new Date(s).getTime() === new Date(excludeStart).getTime()) continue;
            if (new Date(s).getTime() <= Date.now()) continue;
            const key = dateKeyInTz(s, tz);
            const list = next.get(key);
            if (list) list.push(s);
            else next.set(key, [s]);
          }
        }
        for (const list of next.values()) list.sort();
        setSlotsByDay(next);
        setLoading(false);
      })
      .catch((err) => {
        if (ctrl.signal.aborted) return;
        setError(toBookingError(err).message);
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [slug, duration, tz, from, to, refreshKey, retry, excludeStart]);

  const available = useMemo(() => new Set([...slotsByDay.keys()]), [slotsByDay]);

  // A day that has lost its times (refresh, other duration or zone) is no longer selected
  useEffect(() => {
    if (loading) return;
    // (the month on screen is all that is loaded, so a day of another month goes too)
    if (selected && !available.has(selected)) {
      setSelected(null);
      setPending(null);
    }
    // Wide screens open on the first free day, as Calendly does; phones start on the calendar
    if (!autoPicked.current && !selected && available.size > 0) {
      autoPicked.current = true;
      if (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches) {
        setSelected([...available].sort()[0]);
      }
    }
  }, [loading, available, selected]);

  useEffect(() => setPending(null), [duration, tz, refreshKey]);

  const isOutOfRange = useCallback((key: string) => key < today || key > lastKey, [today, lastKey]);
  const canPrev = !sameMonth(month, monthOfKey(today)) && monthFirstKey(month) > today;
  const canNext = monthLastKey(month) < lastKey;

  const pickDay = (key: string) => {
    setSelected(key);
    setPending(null);
    // Phones: the times are under the calendar
    requestAnimationFrame(() => {
      if (window.matchMedia("(max-width: 1023px)").matches) slotsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const daySlots = selected ? slotsByDay.get(selected) ?? [] : [];
  const nextMonthHasRoom = canNext;

  return (
    <div className="flex min-w-0 flex-1 flex-col lg:flex-row">
      <div className="min-w-0 flex-1 p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">Select a date &amp; time</h2>
        <MonthCalendar
          month={month}
          weekStartsOn={weekStartsOn}
          today={today}
          available={available}
          selected={selected}
          isOutOfRange={isOutOfRange}
          loading={loading}
          canPrev={canPrev}
          canNext={canNext}
          onPrev={() => setMonth((m) => shiftMonth(m, -1))}
          onNext={() => setMonth((m) => shiftMonth(m, 1))}
          onSelect={pickDay}
        />

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p>{error}</p>
              <Button type="button" variant="link" size="sm" className="h-auto p-0 text-destructive" onClick={() => setRetry((n) => n + 1)}>
                <RefreshCw className="mr-1 h-3.5 w-3.5" /> Try again
              </Button>
            </div>
          </div>
        )}

        {!loading && !error && available.size === 0 && (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
            <CalendarX2 className="h-5 w-5" />
            <p>No times available in {monthLabel(month)}.</p>
            {nextMonthHasRoom && (
              <Button type="button" variant="outline" size="sm" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
                View next month
              </Button>
            )}
          </div>
        )}
      </div>

      {(selected || loading) && (
        <div
          ref={slotsRef}
          className="scroll-mt-4 border-t border-border/60 p-4 sm:p-6 lg:w-72 lg:shrink-0 lg:border-l lg:border-t-0"
        >
          {loading && !selected ? (
            <div className="space-y-2" aria-hidden>
              <Skeleton className="mb-4 h-5 w-40" />
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-11 w-full rounded-lg" />
              ))}
            </div>
          ) : selected ? (
            <>
              <h3 className="mb-4 text-sm font-semibold text-foreground">{formatDayKey(selected)}</h3>
              {loading ? (
                <div className="space-y-2" aria-hidden>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-11 w-full rounded-lg" />
                  ))}
                </div>
              ) : daySlots.length === 0 ? (
                <p className="text-sm text-muted-foreground">No times left on this day.</p>
              ) : (
                <ul className="grid max-h-[26rem] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-1" aria-label="Available times">
                  {daySlots.map((s) => {
                    const isPending = pending === s;
                    return (
                      <li key={s} className={cn(isPending && "col-span-2 sm:col-span-3 lg:col-span-1")}>
                        {isPending ? (
                          <div className="flex gap-2">
                            <div className="flex h-11 flex-1 items-center justify-center rounded-lg bg-muted text-sm font-semibold text-foreground">
                              {formatTime(s, tz)}
                            </div>
                            <Button type="button" className="h-11 flex-1 rounded-lg" onClick={() => onConfirm(s)} autoFocus>
                              {confirmLabel}
                            </Button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPending(s)}
                            className="h-11 w-full rounded-lg border border-primary/40 text-sm font-semibold text-primary transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {formatTime(s, tz)}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default memo(SlotPicker);
