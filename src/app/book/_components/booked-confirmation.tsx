"use client";

import { CalendarDays, CalendarPlus, CheckCircle2, Download, Globe, Mail, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BookedSlot, BookingLocationType } from "@/lib/api/booking";
import { formatDateLong, formatTime } from "@/lib/booking-time";
import { downloadIcs, googleCalendarUrl, type CalendarItem } from "../_lib/calendar-links";
import { LOCATION_ICON, locationText } from "../_lib/location";

interface BookedConfirmationProps {
  booking: BookedSlot;
  ownerName: string;
  locationType: BookingLocationType;
  locationLabel: string;
  tz: string;
  guestEmail: string;
  manageUrl?: string;
}

const isUrl = (s?: string) => !!s && /^https?:\/\//i.test(s);

/** "You're booked": when, where, add to calendar, and the manage link. */
export function BookedConfirmation({ booking, ownerName, locationType, locationLabel, tz, guestEmail, manageUrl }: BookedConfirmationProps) {
  const LocationIcon = LOCATION_ICON[locationType] ?? LOCATION_ICON.custom;
  const where = booking.location || locationText(locationType, locationLabel);
  const item: CalendarItem = {
    uid: `${booking.id}@airsend.in`,
    title: booking.title,
    start: booking.start,
    end: booking.end,
    location: booking.meeting_url || where,
    url: booking.meeting_url,
    description: [`Booked with ${ownerName} on AirSend.`, manageUrl ? `Reschedule or cancel: ${manageUrl}` : ""].filter(Boolean).join("\n"),
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-10 text-center sm:px-6 sm:py-14">
      <CheckCircle2 className="h-12 w-12 text-emerald-500" aria-hidden />
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">You&apos;re booked</h1>
      <p className="mt-1 text-sm text-muted-foreground">A calendar invitation is on its way.</p>

      <div className="mt-6 w-full space-y-3 rounded-2xl border border-border/70 p-4 text-left text-sm sm:p-5">
        <p className="text-base font-semibold text-foreground">{booking.title}</p>
        <p className="flex items-start gap-2.5 text-foreground">
          <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <span>
            {formatTime(booking.start, tz)} – {formatTime(booking.end, tz)}, {formatDateLong(booking.start, tz)}
          </span>
        </p>
        <p className="flex items-start gap-2.5 text-muted-foreground">
          <Globe className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{tz.replace(/_/g, " ")}</span>
        </p>
        {booking.meeting_url ? (
          <p className="flex items-start gap-2.5">
            <Video className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <a href={booking.meeting_url} target="_blank" rel="noopener noreferrer" className="min-w-0 break-all font-medium text-primary hover:underline">
              {booking.meeting_url}
            </a>
          </p>
        ) : where ? (
          <p className="flex items-start gap-2.5 text-muted-foreground">
            <LocationIcon className="mt-0.5 h-4 w-4 shrink-0" />
            {isUrl(where) ? (
              <a href={where} target="_blank" rel="noopener noreferrer" className="min-w-0 break-all font-medium text-primary hover:underline">
                {where}
              </a>
            ) : (
              <span className="min-w-0 break-words">{where}</span>
            )}
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex w-full flex-col gap-2 sm:flex-row">
        <Button asChild variant="outline" className="flex-1">
          <a href={googleCalendarUrl(item)} target="_blank" rel="noopener noreferrer">
            <CalendarPlus className="h-4 w-4" /> Add to Google Calendar
          </a>
        </Button>
        <Button type="button" variant="outline" className="flex-1" onClick={() => downloadIcs(item, "airsend-booking.ics")}>
          <Download className="h-4 w-4" /> Download .ics
        </Button>
      </div>

      <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Mail className="h-4 w-4 shrink-0" />
        <span>
          An invitation was sent to <span className="font-medium text-foreground">{guestEmail}</span>
        </span>
      </p>
      {manageUrl && (
        <p className="mt-2 text-sm text-muted-foreground">
          Need to make a change?{" "}
          <a href={manageUrl} className="font-medium text-primary hover:underline">
            Reschedule or cancel
          </a>
        </p>
      )}
    </div>
  );
}
