"use client";

import type { ReactNode } from "react";
import { ArrowLeft, CalendarDays, Clock, Globe } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import TimeZoneSelect from "@/components/booking/time-zone-select";
import type { PublicBookingOwner, PublicBookingPage } from "@/lib/api/booking";
import { formatDateLong, formatDuration, formatTime } from "@/lib/booking-time";
import { LOCATION_ICON, locationText } from "../_lib/location";

interface EventSummaryProps {
  page: PublicBookingPage;
  owner: PublicBookingOwner;
  duration: number;
  onDurationChange?: (minutes: number) => void;
  tz: string;
  onTzChange?: (tz: string) => void;
  /** The chosen start, once picked */
  start?: string | null;
  onBack?: () => void;
  children?: ReactNode;
}

const initial = (name: string) => (name.trim()[0] || "?").toUpperCase();

/** The left part of the card: who, what, how long, where, and in which time zone. */
export function EventSummary({ page, owner, duration, onDurationChange, tz, onTzChange, start, onBack, children }: EventSummaryProps) {
  const LocationIcon = LOCATION_ICON[page.location_type] ?? LOCATION_ICON.custom;
  const durations = page.durations?.length ? page.durations : [page.default_duration];
  const end = start ? new Date(new Date(start).getTime() + duration * 60_000).toISOString() : null;

  return (
    <aside className="relative border-b border-border/60 p-4 sm:p-6 lg:w-80 lg:shrink-0 lg:border-b-0 lg:border-r">
      {onBack && (
        <Button type="button" variant="outline" size="icon" className="mb-4 h-9 w-9 rounded-full" onClick={onBack} aria-label="Back">
          <ArrowLeft className="h-4 w-4" />
        </Button>
      )}

      <div className="flex items-center gap-3 lg:block">
        <Avatar className="h-11 w-11 lg:mb-3 lg:h-14 lg:w-14">
          {owner.avatar_url && <AvatarImage src={owner.avatar_url} alt="" />}
          <AvatarFallback className="bg-primary/10 text-base font-semibold text-primary">{initial(owner.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-muted-foreground">{owner.name}</p>
          <h1 className="text-xl font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{page.title}</h1>
        </div>
      </div>

      <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
        <li className="flex items-start gap-2.5">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" />
          {durations.length > 1 && onDurationChange ? (
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Duration">
              {durations.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={d === duration}
                  onClick={() => onDurationChange(d)}
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                    d === duration
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-foreground hover:border-primary/60 hover:text-primary",
                  )}
                >
                  {formatDuration(d)}
                </button>
              ))}
            </div>
          ) : (
            <span className="font-medium">{formatDuration(duration)}</span>
          )}
        </li>
        <li className="flex items-start gap-2.5">
          <LocationIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="min-w-0 break-words font-medium">{locationText(page.location_type, page.location_label)}</span>
        </li>
        {start && end && (
          <li className="flex items-start gap-2.5 text-foreground">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="font-medium">
              {formatTime(start, tz)} – {formatTime(end, tz)}, {formatDateLong(start, tz)}
            </span>
          </li>
        )}
        {onTzChange ? (
          <li className="flex items-center">
            <TimeZoneSelect value={tz} onChange={onTzChange} variant="ghost" className="max-w-full" />
          </li>
        ) : (
          <li className="flex items-start gap-2.5">
            <Globe className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="font-medium">{tz.replace(/_/g, " ")}</span>
          </li>
        )}
      </ul>

      {page.description && (
        <p className="mt-4 whitespace-pre-line break-words text-sm leading-relaxed text-foreground/80">{page.description}</p>
      )}
      {children}
    </aside>
  );
}
