"use client";

import { memo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { BOOKING_SETTINGS_HREF, getMyBookingLink, toBookingError } from "@/lib/api/booking";
import { useBookingAllowed } from "@/hooks/use-booking-allowed";

/** Calendar toolbar: copies the booking page link, or opens its settings when there is no page yet. */
function BookingPageButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  // Not offered when the organization turned booking pages off
  const bookingAllowed = useBookingAllowed();

  const onClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const link = await getMyBookingLink();
      if (!link) {
        toast.info("Set up your booking page first.");
        router.push(BOOKING_SETTINGS_HREF);
        return;
      }
      try {
        await navigator.clipboard.writeText(link.url);
        toast.success(link.enabled ? "Booking link copied." : "Booking link copied. Your page is off, so it shows \u201cnot available\u201d.", {
          description: link.url,
          action: { label: "Settings", onClick: () => router.push(BOOKING_SETTINGS_HREF) },
        });
      } catch {
        toast.message("Your booking link", { description: link.url });
      }
    } catch (err) {
      toast.error(toBookingError(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (!bookingAllowed) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 px-2 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={onClick}
          aria-label="Copy booking page link"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarClock className="h-4 w-4" />}
          <span className="hidden xl:inline">Booking page</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>Copy booking page link</TooltipContent>
    </Tooltip>
  );
}

export default memo(BookingPageButton);
