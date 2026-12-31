"use client";

import { memo, useCallback, useEffect, useState } from "react";
import { CalendarCheck2, Loader2, RefreshCw, Video } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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
import { cn } from "@/lib/utils";
import { cancelBooking, listBookings, toBookingError, type Booking } from "@/lib/api/booking";
import { formatDateShort, formatTime, guestTimeZone } from "@/lib/booking-time";

type Scope = "upcoming" | "past";

/** The owner's bookings (upcoming or past), with Cancel on upcoming ones. Times are in this browser's zone. */
function UpcomingBookings({ refreshKey = 0 }: { refreshKey?: number }) {
  const [scope, setScope] = useState<Scope>("upcoming");
  const [items, setItems] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [target, setTarget] = useState<Booking | null>(null);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const tz = guestTimeZone();

  useEffect(() => {
    let live = true;
    setItems(null);
    setError(null);
    listBookings(scope)
      .then((list) => {
        if (!live) return;
        const sorted = [...list].sort((a, b) => a.start.localeCompare(b.start));
        setItems(scope === "past" ? sorted.reverse() : sorted);
      })
      .catch((err) => live && setError(toBookingError(err).message));
    return () => {
      live = false;
    };
  }, [scope, reload, refreshKey]);

  const confirmCancel = useCallback(async () => {
    if (!target) return;
    setCancelling(true);
    try {
      const b = await cancelBooking(target.id, reason.trim() || undefined);
      setItems((list) => list?.map((x) => (x.id === target.id ? { ...x, ...b, status: "cancelled" } : x)) ?? null);
      toast.success(`Cancelled. ${target.guest_name || target.guest_email} gets an email.`);
      setTarget(null);
    } catch (err) {
      toast.error(toBookingError(err).message);
    } finally {
      setCancelling(false);
    }
  }, [target, reason]);

  return (
    <div className="space-y-3 pt-4">
      <div className="flex items-center justify-between gap-2 px-2">
        <div className="flex items-center gap-0.5 rounded-lg bg-muted/50 p-0.5" role="tablist" aria-label="Bookings">
          {(["upcoming", "past"] as Scope[]).map((s) => (
            <Button
              key={s}
              type="button"
              role="tab"
              aria-selected={scope === s}
              variant="ghost"
              size="sm"
              className={cn(
                "h-7 px-3 text-xs font-medium capitalize",
                scope === s ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
              onClick={() => setScope(s)}
            >
              {s}
            </Button>
          ))}
        </div>
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setReload((n) => n + 1)} aria-label="Refresh bookings">
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {error ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => setReload((n) => n + 1)}>
            Try again
          </Button>
        </div>
      ) : items === null ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          <CalendarCheck2 className="h-5 w-5" />
          {scope === "upcoming" ? "No upcoming bookings yet. Share your link to get some." : "No past bookings."}
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((b) => {
            const cancelled = b.status === "cancelled";
            return (
              <li key={b.id} className="flex flex-col gap-3 rounded-xl border border-border/60 bg-background/60 p-3 sm:flex-row sm:items-center">
                <div className="w-full shrink-0 sm:w-36">
                  <p className={cn("text-sm font-semibold", cancelled ? "text-muted-foreground line-through" : "text-foreground")}>{formatDateShort(b.start, tz)}</p>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {formatTime(b.start, tz)} – {formatTime(b.end, tz)}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate text-sm font-medium text-foreground">
                    <span className="truncate">{b.guest_name || b.guest_email}</span>
                    {cancelled && <Badge variant="outline" className="shrink-0 text-[10px] font-normal text-destructive">Cancelled</Badge>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{b.guest_email}</p>
                  {b.notes && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{b.notes}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                  {b.meeting_url && !cancelled && (
                    <Button asChild variant="ghost" size="sm" className="h-8">
                      <a href={b.meeting_url} target="_blank" rel="noopener noreferrer">
                        <Video className="h-4 w-4" /> Join
                      </a>
                    </Button>
                  )}
                  {scope === "upcoming" && !cancelled && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-destructive hover:text-destructive"
                      onClick={() => {
                        setReason("");
                        setTarget(b);
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AlertDialog open={!!target} onOpenChange={(open) => !open && !cancelling && setTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
            <AlertDialogDescription>
              {target && (
                <>
                  {target.guest_name || target.guest_email}, {formatDateShort(target.start, tz)} at {formatTime(target.start, tz)}. They get a
                  cancellation email and the event leaves your calendar.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="owner-cancel-reason">Reason (optional, sent to the guest)</Label>
            <Textarea id="owner-cancel-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>Keep it</AlertDialogCancel>
            <Button type="button" variant="destructive" disabled={cancelling} onClick={confirmCancel}>
              {cancelling && <Loader2 className="h-4 w-4 animate-spin" />}
              Cancel booking
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default memo(UpcomingBookings);
