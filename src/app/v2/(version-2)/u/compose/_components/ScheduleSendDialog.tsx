"use client";

import React, { useMemo, useState } from "react";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** The API accepts a send time up to this far ahead. */
const MAX_DAYS_AHEAD = 365;

const at = (base: Date, days: number, hour: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
};

function presets(now: Date) {
  const nextMonday = (8 - now.getDay()) % 7 || 7;
  const list = [
    { label: "Tomorrow morning", when: at(now, 1, 8) },
    { label: "Tomorrow afternoon", when: at(now, 1, 13) },
    { label: "Monday morning", when: at(now, nextMonday, 8) },
  ];
  if (now.getHours() < 16) list.unshift({ label: "This afternoon", when: at(now, 0, 17) });
  return list;
}

/** `yyyy-MM-ddTHH:mm` in local time, for <input type="datetime-local">. */
const toLocalInput = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const fmt = (d: Date) => d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function ScheduleSendDialog({ open, onOpenChange, onSchedule }: { open: boolean; onOpenChange: (open: boolean) => void; onSchedule: (when: Date) => void }) {
  const now = useMemo(() => new Date(), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const [custom, setCustom] = useState("");
  const [error, setError] = useState<string | null>(null);

  const pick = (when: Date) => {
    const ms = when.getTime() - Date.now();
    if (!Number.isFinite(ms) || ms < 60_000) return setError("Pick a time at least a minute from now.");
    if (ms > MAX_DAYS_AHEAD * 86_400_000) return setError(`Pick a time within ${MAX_DAYS_AHEAD} days.`);
    setError(null);
    onSchedule(when);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="h-4 w-4" /> Schedule send
          </DialogTitle>
          <DialogDescription className="text-xs">
            The message is queued now and goes out at the chosen time ({Intl.DateTimeFormat().resolvedOptions().timeZone}). It cannot be cancelled once scheduled.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          {presets(now).map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => pick(p.when)}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
            >
              <span>{p.label}</span>
              <span className="text-xs text-muted-foreground">{fmt(p.when)}</span>
            </button>
          ))}
        </div>
        <form
          className="space-y-1.5 border-t pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (custom) pick(new Date(custom));
          }}
        >
          <Label htmlFor="schedule-at" className="text-xs">
            Pick date and time
          </Label>
          <div className="flex gap-2">
            <Input
              id="schedule-at"
              type="datetime-local"
              value={custom}
              min={toLocalInput(new Date(now.getTime() + 60_000))}
              max={toLocalInput(new Date(now.getTime() + MAX_DAYS_AHEAD * 86_400_000))}
              onChange={(e) => {
                setCustom(e.target.value);
                setError(null);
              }}
              className="h-9 flex-1 text-sm"
            />
            <Button type="submit" size="sm" className="h-9" disabled={!custom}>
              Schedule
            </Button>
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </form>
      </DialogContent>
    </Dialog>
  );
}
