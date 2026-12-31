"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  bookSlot,
  getPublicBookingPage,
  toBookingError,
  type BookedSlot,
  type PublicBookingOwner,
  type PublicBookingPage,
} from "@/lib/api/booking";
import { guestTimeZone } from "@/lib/booking-time";
import { BookingMessage, BookingShell, BookingSkeleton } from "../_components/booking-shell";
import { EventSummary } from "../_components/event-summary";
import SlotPicker from "../_components/slot-picker";
import { DetailsForm, type GuestDetails } from "../_components/details-form";
import { BookedConfirmation } from "../_components/booked-confirmation";

// The public booking page (/book/<slug>): no AirSend sign-in. Pick a day and a time in your own time zone, enter your
// details, and both sides get the invitation. Calls to cal-dev carry no credentials (lib/api/booking publicApi).
// page.tsx loads the page on the server and passes it as `initial`; a link with no page or no mailbox behind it never
// gets here (not-found.tsx). With no `initial` (cal-dev not reachable from the server) it loads here.

type Load =
  | { state: "loading" }
  | { state: "missing" }
  | { state: "error"; message: string }
  | { state: "ready"; page: PublicBookingPage; owner: PublicBookingOwner };

type Step = "pick" | "details" | "done";

type Loaded = { page: PublicBookingPage; owner: PublicBookingOwner };

/** The page's default length when it offers it, else its first one. */
function startDuration(page: PublicBookingPage): number {
  const durations = page.durations?.length ? page.durations : [page.default_duration];
  return durations.includes(page.default_duration) ? page.default_duration : durations[0];
}

export default function BookingClient({ slug, initial }: { slug: string; initial: Loaded | null }) {
  const [load, setLoad] = useState<Load>(() => (initial ? { state: "ready", ...initial } : { state: "loading" }));
  const [reload, setReload] = useState(0);
  const [tz, setTz] = useState<string | null>(null);
  const [duration, setDuration] = useState(() => (initial ? startDuration(initial.page) : 30));
  const [step, setStep] = useState<Step>("pick");
  const [start, setStart] = useState<string | null>(null);
  const [details, setDetails] = useState<GuestDetails | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [booked, setBooked] = useState<{ booking: BookedSlot; manageUrl: string } | null>(null);

  // The guest's zone is known only in the browser
  useEffect(() => setTz(guestTimeZone()), []);

  useEffect(() => {
    // Loaded on the server: fetched here only to try again after an error
    if (initial && reload === 0) return;
    if (!slug) {
      setLoad({ state: "missing" });
      return;
    }
    let live = true;
    setLoad({ state: "loading" });
    getPublicBookingPage(slug)
      .then(({ page, owner }) => {
        if (!live) return;
        setLoad({ state: "ready", page, owner });
        setDuration(startDuration(page));
      })
      .catch((err) => {
        if (!live) return;
        const e = toBookingError(err);
        setLoad(e.status === 404 || e.status === 403 || e.status === 410 ? { state: "missing" } : { state: "error", message: e.message });
      });
    return () => {
      live = false;
    };
  }, [slug, reload, initial]);

  const ownerName = load.state === "ready" ? load.owner.name : null;
  useEffect(() => {
    document.title = ownerName ? `Book a time with ${ownerName} | AirSend` : "Book a time | AirSend";
  }, [ownerName]);

  const pickSlot = useCallback((s: string) => {
    setStart(s);
    setBookError(null);
    setStep("details");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const backToPick = useCallback(() => {
    setStep("pick");
    setBookError(null);
  }, []);

  const book = async (d: GuestDetails) => {
    if (!start || !tz) return;
    setDetails(d);
    setSubmitting(true);
    setBookError(null);
    try {
      const r = await bookSlot(slug, {
        start,
        duration,
        name: d.name,
        email: d.email,
        notes: d.notes || undefined,
        tz,
      });
      setBooked({ booking: r.booking, manageUrl: r.manage_url });
      setStep("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const e = toBookingError(err);
      if (e.status === 409) {
        toast.error("Someone just booked that time. Pick another one.");
        setStart(null);
        setRefreshKey((n) => n + 1);
        setStep("pick");
      } else {
        setBookError(e.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (load.state === "loading" || !tz) {
    return (
      <BookingShell>
        <BookingSkeleton />
      </BookingShell>
    );
  }

  if (load.state === "missing") {
    return (
      <BookingShell className="max-w-xl">
        <BookingMessage title="This booking page isn't available">
          The link may be wrong, the mailbox it belongs to may no longer exist, or its owner has turned it off. Ask them
          for a new link.
        </BookingMessage>
      </BookingShell>
    );
  }

  if (load.state === "error") {
    return (
      <BookingShell className="max-w-xl">
        <BookingMessage icon={<WifiOff className="h-7 w-7" />} title="Couldn't load this page">
          <p>{load.message}</p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => setReload((n) => n + 1)}>
            <RefreshCw className="h-4 w-4" /> Try again
          </Button>
        </BookingMessage>
      </BookingShell>
    );
  }

  const { page, owner } = load;

  if (step === "done" && booked && details) {
    return (
      <BookingShell className="max-w-2xl">
        <BookedConfirmation
          booking={booked.booking}
          ownerName={owner.name}
          locationType={page.location_type}
          locationLabel={page.location_label}
          tz={tz}
          guestEmail={details.email}
          manageUrl={booked.manageUrl}
        />
      </BookingShell>
    );
  }

  return (
    <BookingShell className={step === "details" ? "max-w-3xl" : undefined}>
      <div className="flex flex-col lg:flex-row">
        <EventSummary
          page={page}
          owner={owner}
          duration={duration}
          onDurationChange={step === "pick" ? setDuration : undefined}
          tz={tz}
          onTzChange={step === "pick" ? setTz : undefined}
          start={step === "details" ? start : null}
          onBack={step === "details" ? backToPick : undefined}
        />
        {/* Stays mounted under the form, so Back returns to the same month and day */}
        <div className={step === "pick" ? "contents" : "hidden"}>
          <SlotPicker
            slug={slug}
            duration={duration}
            tz={tz}
            maxDaysAhead={page.max_days_ahead}
            refreshKey={refreshKey}
            onConfirm={pickSlot}
          />
        </div>
        {step === "details" && (
          <DetailsForm initial={details ?? undefined} submitting={submitting} error={bookError} onSubmit={book} onBack={backToPick} />
        )}
      </div>
    </BookingShell>
  );
}
