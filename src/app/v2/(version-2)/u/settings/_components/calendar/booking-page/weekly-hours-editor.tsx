"use client";

import { memo } from "react";
import { CopyPlus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { WEEKDAYS, type TimeRange, type Weekday, type WeeklyHours } from "@/lib/api/booking";
import { NINE_TO_FIVE } from "./defaults";

const DAY_NAME: Record<Weekday, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

const WORKDAYS: Weekday[] = ["mon", "tue", "wed", "thu", "fri"];

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const toHHMM = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** The problem with a day's ranges (end before start, overlaps), or null. */
export function dayProblem(ranges: TimeRange[]): string | null {
  const sorted = [...ranges].sort((a, b) => toMin(a.start) - toMin(b.start));
  for (let i = 0; i < sorted.length; i++) {
    if (toMin(sorted[i].end) <= toMin(sorted[i].start)) return "Each end time must be after its start time.";
    if (i > 0 && toMin(sorted[i].start) < toMin(sorted[i - 1].end)) return "Times overlap.";
  }
  return null;
}

export function weeklyHoursProblem(hours: WeeklyHours): string | null {
  for (const d of WEEKDAYS) {
    const p = dayProblem(hours[d] ?? []);
    if (p) return `${DAY_NAME[d]}: ${p}`;
  }
  if (WEEKDAYS.every((d) => (hours[d] ?? []).length === 0)) return "Turn on at least one day.";
  return null;
}

interface WeeklyHoursEditorProps {
  value: WeeklyHours;
  onChange: (next: WeeklyHours) => void;
  disabled?: boolean;
}

/** Per day: on/off, one or more time ranges, and "copy to all weekdays". */
function WeeklyHoursEditor({ value, onChange, disabled }: WeeklyHoursEditorProps) {
  const setDay = (day: Weekday, ranges: TimeRange[]) => onChange({ ...value, [day]: ranges });

  const addRange = (day: Weekday) => {
    const ranges = value[day] ?? [];
    const last = ranges[ranges.length - 1];
    const start = last ? Math.min(toMin(last.end) + 60, 23 * 60) : 9 * 60;
    const end = Math.min(start + 60, 23 * 60 + 59);
    setDay(day, [...ranges, { start: toHHMM(start), end: end <= start ? "23:59" : toHHMM(end) }]);
  };

  const copyToWeekdays = (day: Weekday) => {
    const ranges = value[day] ?? [];
    const next = { ...value };
    for (const d of WORKDAYS) next[d] = ranges.map((r) => ({ ...r }));
    onChange(next);
  };

  return (
    <div className={cn("space-y-1 py-2", disabled && "pointer-events-none opacity-60")}>
      {WEEKDAYS.map((day) => {
        const ranges = value[day] ?? [];
        const on = ranges.length > 0;
        const problem = on ? dayProblem(ranges) : null;
        return (
          <div key={day} className="rounded-xl px-2 py-2 transition-colors hover:bg-muted/40">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <label className="flex h-9 shrink-0 items-center gap-3 sm:w-36">
                <Switch
                  checked={on}
                  onCheckedChange={(c) => setDay(day, c ? NINE_TO_FIVE.map((r) => ({ ...r })) : [])}
                  aria-label={`${DAY_NAME[day]} available`}
                />
                <span className={cn("text-sm font-medium", on ? "text-foreground" : "text-muted-foreground")}>{DAY_NAME[day]}</span>
              </label>

              <div className="min-w-0 flex-1 space-y-2">
                {!on ? (
                  <p className="flex h-9 items-center text-sm text-muted-foreground">Unavailable</p>
                ) : (
                  ranges.map((r, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input
                        type="time"
                        step={300}
                        value={r.start}
                        onChange={(e) => setDay(day, ranges.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))}
                        className="h-9 w-[7.5rem] bg-background/80 tabular-nums"
                        aria-label={`${DAY_NAME[day]} from`}
                      />
                      <span className="text-muted-foreground">–</span>
                      <Input
                        type="time"
                        step={300}
                        value={r.end}
                        onChange={(e) => setDay(day, ranges.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))}
                        className="h-9 w-[7.5rem] bg-background/80 tabular-nums"
                        aria-label={`${DAY_NAME[day]} until`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                        onClick={() => setDay(day, ranges.filter((_, j) => j !== i))}
                        aria-label="Remove these hours"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                      {i === 0 && (
                        <div className="ml-auto flex items-center sm:ml-0">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => addRange(day)} aria-label="Add hours">
                                <Plus className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Add hours</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                onClick={() => copyToWeekdays(day)}
                                aria-label={`Copy ${DAY_NAME[day]} to all weekdays`}
                              >
                                <CopyPlus className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Copy to all weekdays</TooltipContent>
                          </Tooltip>
                        </div>
                      )}
                    </div>
                  ))
                )}
                {problem && <p className="text-xs text-destructive">{problem}</p>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default memo(WeeklyHoursEditor);
