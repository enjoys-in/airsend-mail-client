"use client";

import { memo, useMemo } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDayKey, monthGrid, monthLabel, weekdayLabels, type MonthRef } from "@/lib/booking-time";

interface MonthCalendarProps {
  month: MonthRef;
  weekStartsOn: number;
  today: string;
  /** Days with at least one free time */
  available: Set<string>;
  selected: string | null;
  /** A day outside the bookable range (past, beyond max days ahead) */
  isOutOfRange: (key: string) => boolean;
  loading: boolean;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSelect: (key: string) => void;
}

/** A Calendly-style month: bookable days are tinted and clickable, the rest are muted. */
function MonthCalendar({
  month,
  weekStartsOn,
  today,
  available,
  selected,
  isOutOfRange,
  loading,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onSelect,
}: MonthCalendarProps) {
  const cells = useMemo(() => monthGrid(month, weekStartsOn), [month, weekStartsOn]);
  const heads = useMemo(() => weekdayLabels(weekStartsOn), [weekStartsOn]);

  return (
    <div className="w-full">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold text-foreground" aria-live="polite">
          {monthLabel(month)}
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Loading times" />}
        </h3>
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9 rounded-full" onClick={onPrev} disabled={!canPrev} aria-label="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9 rounded-full" onClick={onNext} disabled={!canNext} aria-label="Next month">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div role="grid" aria-label={monthLabel(month)} className="grid grid-cols-7 gap-y-1.5 text-center">
        {heads.map((h) => (
          <div key={h} role="columnheader" className="pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {h}
          </div>
        ))}
        {cells.map((key, i) => {
          if (!key) return <div key={`blank-${i}`} aria-hidden />;
          const day = Number(key.slice(8));
          const isAvailable = available.has(key) && !isOutOfRange(key);
          const isSelected = selected === key;
          const isToday = key === today;
          return (
            <div key={key} role="gridcell" className="flex justify-center">
              <button
                type="button"
                disabled={!isAvailable}
                onClick={() => onSelect(key)}
                aria-pressed={isSelected}
                aria-label={`${formatDayKey(key)}${isAvailable ? ", times available" : ""}`}
                className={cn(
                  "relative flex aspect-square w-full max-w-11 items-center justify-center rounded-full text-sm tabular-nums transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  isAvailable
                    ? isSelected
                      ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                      : "bg-primary/10 font-semibold text-primary hover:bg-primary/20"
                    : "cursor-default text-muted-foreground/50",
                )}
              >
                {day}
                {isToday && (
                  <span
                    className={cn(
                      "absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full",
                      isSelected ? "bg-primary-foreground" : isAvailable ? "bg-primary" : "bg-muted-foreground/60",
                    )}
                  />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default memo(MonthCalendar);
