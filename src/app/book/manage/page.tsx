"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Clock, Link2Off, Loader2, RefreshCw, Video, WifiOff, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import TimeZoneSelect from "@/components/booking/time-zone-select";
import {
  cancelManagedBooking,
  getManagedBooking,
  getPublicBookingPage,
  rescheduleManagedBooking,
  toBookingError,
  type Booking,
  type ManagedBooking,
} from "@/lib/api/booking";
import { formatDateLong, formatDuration, formatTime, guestTimeZone } from "@/lib/booking-time";
import { BookingMessage, BookingShell, BookingSkeleton } from "../_components/booking-shell";
import SlotPicker from "../_components/slot-picker";

// /book/manage?token=…: the guest's own booking, from the link in their invitation. Cancel it (with an optional
// reason) or move it to another free time of the same page and length. No sign-in; the token is the key.

type Load =
  | { state: "loading" }
  | { state: "invalid" }
  | { state: "error"; message: string }
  | { state: "ready"; data: ManagedBooking };

type Mode = "view" | "reschedule" | "confirm" | "rescheduled" | "cancelled";

const DEFAULT_MAX_DAYS = 60;

function minutesBetween(start: string, end: string) {
  return Math.max(5, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60_000));
}

function When({ booking, tz, strike }: { booking: Pick<Booking, "start" | "end">; tz: string; strike?: boolean }) {
  return (
    <span className={strike ? "text-muted-foreground line-through" : "text-foreground"}>
      {formatTime(booking.start, tz)} – {formatTime(booking.end, tz)}, {formatDateLong(booking.start, tz)}
    </span>
  );
}

function ManageBooking() {
  const token = useSearchParams()?.get("token") ?? "";
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [reload, setReload] = useState(0);
  const [tz, setTz] = useState<string | null>(null);
  const [maxDays, setMaxDays] = useState(DEFAULT_MAX_DAYS);
  const [mode, setMode] = useState<Mode>("view");
  const [newStart, setNewStart] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [working, setWorking] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => setTz(guestTimeZone()), []);

  useEffect(() => {
    if (!token) {
      setLoad({ state: "invalid" });
      return;
    }
    let live = true;
    setLoad({ state: "loading" });
    getManagedBooking(token)
      .then((data) => {
        if (!live) return;
        setLoad({ state: "ready", data });
        if (data.booking.status === "cancelled") setMode("cancelled");
        // How far ahead the page books (for the calendar); the manage answer doesn't carry it
        getPublicBookingPage(data.page.slug)
          .then(({ page }) => live && setMaxDays(page.max_days_ahead || DEFAULT_MAX_DAYS))
          .catch(() => undefined);
      })
      .catch((err) => {
        if (!live) return;
        const e = toBookingError(err);
        setLoad(e.status === 404 || e.status === 403 || e.status === 410 || e.status === 400 ? { state: "invalid" } : { state: "error", message: e.message });
      });
    return () => {
      live = false;
    };
  }, [token, reload]);

  if (load.state === "loading" || !tz) {
    return (
      <BookingShell className="max-w-2xl">
        <BookingSkeleton />
      </BookingShell>
    );
  }

  if (load.state === "invalid") {
    return (
      <BookingShell className="max-w-xl">
        <BookingMessage icon={<Link2Off className="h-7 w-7" />} title="This link doesn't work">
          It may be incomplete or out of date. Open the link in your latest invitation email.
        </BookingMessage>
      </BookingShell>
    );
  }

  if (load.state === "error") {
    return (
      <BookingShell className="max-w-xl">
        <BookingMessage icon={<WifiOff className="h-7 w-7" />} title="Couldn't load your booking">
          <p>{load.message}</p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => setReload((n) => n + 1)}>
            <RefreshCw className="h-4 w-4" /> Try again
          </Button>
        </BookingMessage>
      </BookingShell>
    );
  }

  const { booking, page } = load.data;
  const duration = minutesBetween(booking.start, booking.end);
  const setBooking = (b: Booking) => setLoad({ state: "ready", data: { ...load.data, booking: { ...booking, ...b } } });

  const confirmCancel = async () => {
    setWorking(true);
    setActionError(null);
    try {
      const b = await cancelManagedBooking(token, reason.trim() || undefined);
      setBooking({ ...b, status: "cancelled" });
      setCancelOpen(false);
      setMode("cancelled");
    } catch (err) {
      setActionError(toBookingError(err).message);
    } finally {
      setWorking(false);
    }
  };

  const confirmReschedule = async () => {
    if (!newStart) return;
    setWorking(true);
    setActionError(null);
    try {
      const b = await rescheduleManagedBooking(token, newStart);
      setBooking(b);
      setMode("rescheduled");
    } catch (err) {
      const e = toBookingError(err);
      if (e.status === 409) {
        toast.error("Someone just booked that time. Pick another one.");
        setNewStart(null);
        setRefreshKey((n) => n + 1);
        setMode("reschedule");
      } else {
        setActionError(e.message);
      }
    } finally {
      setWorking(false);
    }
  };

  // ── Pick a new time ──
  if (mode === "reschedule") {
    return (
      <BookingShell>
        <div className="flex flex-col lg:flex-row">
          <aside className="border-b border-border/60 p-4 sm:p-6 lg:w-80 lg:shrink-0 lg:border-b-0 lg:border-r">
            <Button type="button" variant="outline" size="icon" className="mb-4 h-9 w-9 rounded-full" onClick={() => setMode("view")} aria-label="Back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <p className="text-sm font-medium text-muted-foreground">Reschedule</p>
            <h1 className="text-xl font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{page.title}</h1>
            <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="font-medium">{formatDuration(duration)}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="font-medium">
                  Now: <When booking={booking} tz={tz} />
                </span>
              </li>
              <li className="flex items-center">
                <TimeZoneSelect value={tz} onChange={setTz} variant="ghost" className="max-w-full" />
              </li>
            </ul>
          </aside>
          <SlotPicker
            slug={page.slug}
            duration={duration}
            tz={tz}
            maxDaysAhead={maxDays}
            refreshKey={refreshKey}
            excludeStart={booking.start}
            onConfirm={(s) => {
              setNewStart(s);
              setActionError(null);
              setMode("confirm");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </div>
      </BookingShell>
    );
  }

  // ── Confirm the new time ──
  if (mode === "confirm" && newStart) {
    const next = { start: newStart, end: new Date(new Date(newStart).getTime() + duration * 60_000).toISOString() };
    return (
      <BookingShell className="max-w-xl">
        <div className="space-y-5 p-5 sm:p-8">
          <h1 className="text-xl font-semibold text-foreground">Move your booking?</h1>
          <div className="space-y-3 rounded-2xl border border-border/70 p-4 text-sm">
            <p className="font-semibold text-foreground">{page.title}</p>
            <p className="flex items-start gap-2.5">
              <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <When booking={booking} tz={tz} strike />
            </p>
            <p className="flex items-start gap-2.5 font-medium">
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <When booking={next} tz={tz} />
            </p>
            <p className="pl-6 text-xs text-muted-foreground">{tz.replace(/_/g, " ")}</p>
          </div>
          {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={working} onClick={() => setMode("reschedule")}>
              Back
            </Button>
            <Button type="button" disabled={working} onClick={confirmReschedule}>
              {working && <Loader2 className="h-4 w-4 animate-spin" />}
              Reschedule
            </Button>
          </div>
        </div>
      </BookingShell>
    );
  }

  // ── The booking ──
  const cancelled = mode === "cancelled" || booking.status === "cancelled";
  const past = new Date(booking.end).getTime() < Date.now();

  return (
    <BookingShell className="max-w-xl">
      <div className="space-y-5 p-5 sm:p-8">
        {mode === "rescheduled" && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 p-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> Rescheduled. An updated invitation was sent to {booking.guest_email}.
          </div>
        )}
        {cancelled && (
          <div className="flex items-center gap-2 rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive">
            <XCircle className="h-4 w-4 shrink-0" /> This booking is cancelled.
          </div>
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Your booking</p>
            <h1 className="text-xl font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{page.title}</h1>
          </div>
          <Badge variant={cancelled ? "destructive" : "outline"} className="shrink-0 capitalize">
            {cancelled ? "Cancelled" : past ? "Past" : "Confirmed"}
          </Badge>
        </div>

        <div className="space-y-3 rounded-2xl border border-border/70 p-4 text-sm">
          <p className="flex items-start gap-2.5">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <When booking={booking} tz={tz} strike={cancelled} />
          </p>
          <p className="flex items-start gap-2.5 text-muted-foreground">
            <Clock className="mt-0.5 h-4 w-4 shrink-0" />
            {formatDuration(duration)} · {booking.guest_name} ({booking.guest_email})
          </p>
          {booking.meeting_url && !cancelled && (
            <p className="flex items-start gap-2.5">
              <Video className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <a href={booking.meeting_url} target="_blank" rel="noopener noreferrer" className="min-w-0 break-all font-medium text-primary hover:underline">
                {booking.meeting_url}
              </a>
            </p>
          )}
          {booking.notes && <p className="whitespace-pre-line break-words border-t border-border/50 pt-3 text-muted-foreground">{booking.notes}</p>}
          <div className="border-t border-border/50 pt-2">
            <TimeZoneSelect value={tz} onChange={setTz} variant="ghost" className="max-w-full" />
          </div>
        </div>

        {cancelled ? (
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <a href={`/book/${encodeURIComponent(page.slug)}`}>Book a new time</a>
          </Button>
        ) : past ? null : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" className="flex-1" onClick={() => setMode("reschedule")}>
              Reschedule
            </Button>
            <Button
              type="button"
              variant="outline"
              className="flex-1 text-destructive hover:text-destructive"
              onClick={() => {
                setReason("");
                setActionError(null);
                setCancelOpen(true);
              }}
            >
              Cancel booking
            </Button>
          </div>
        )}
      </div>

      <AlertDialog open={cancelOpen} onOpenChange={(open) => !working && setCancelOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
            <AlertDialogDescription>
              <When booking={booking} tz={tz} />. Both of you get a cancellation email.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="cancel-reason">Reason (optional)</Label>
            <Textarea id="cancel-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Keep it</AlertDialogCancel>
            <Button type="button" variant="destructive" disabled={working} onClick={confirmCancel}>
              {working && <Loader2 className="h-4 w-4 animate-spin" />}
              Cancel booking
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </BookingShell>
  );
}

export default function ManageBookingPage() {
  return (
    <Suspense
      fallback={
        <BookingShell className="max-w-2xl">
          <BookingSkeleton />
        </BookingShell>
      }
    >
      <ManageBooking />
    </Suspense>
  );
}
