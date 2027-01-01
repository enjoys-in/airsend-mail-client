"use client";

import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { BOOKING_SETTINGS_HREF, getMyBookingLink, toBookingError } from "@/lib/api/booking";
import { useBookingAllowed } from "@/hooks/use-booking-allowed";

/**
 * "Insert booking link" in the composer's More formatting menu: puts "Book a time with me", linked to the sender's
 * booking page, at the cursor. Without a page it opens the booking page settings.
 */
export function InsertBookingLinkItem({ editor }: { editor: Editor }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  // Not offered when the organization turned booking pages off
  const bookingAllowed = useBookingAllowed();

  const insert = async () => {
    if (busy) return;
    // The cursor before the menu took the focus
    const { from, to } = editor.state.selection;
    setBusy(true);
    try {
      const link = await getMyBookingLink();
      if (!link) {
        toast.info("Set up your booking page first.");
        router.push(BOOKING_SETTINGS_HREF);
        return;
      }
      const size = editor.state.doc.content.size;
      const range = to <= size ? { from, to } : { from: size, to: size };
      editor
        .chain()
        .focus()
        .insertContentAt(range, [
          { type: "text", text: "Book a time with me", marks: [{ type: "link", attrs: { href: link.url } }] },
          { type: "text", text: " " },
        ])
        .run();
      if (!link.enabled) toast.warning("Your booking page is off. Turn it on in Settings › Calendar so the link works.");
    } catch (err) {
      toast.error(toBookingError(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (!bookingAllowed) return null;

  return (
    <DropdownMenuItem className="justify-between text-xs" disabled={busy} onClick={() => void insert()}>
      <span className="flex items-center gap-2">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarClock className="h-4 w-4" />} Insert booking link
      </span>
    </DropdownMenuItem>
  );
}
