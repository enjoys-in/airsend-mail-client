import { BookingMessage, BookingShell } from "../_components/booking-shell";

// /book/<slug> when there is no such page, it is off, or its owner's mailbox does not exist or may not have one.
export default function BookingNotFound() {
  return (
    <BookingShell className="max-w-xl">
      <BookingMessage title="This booking page isn't available">
        The link may be wrong, the mailbox it belongs to may no longer exist, or its owner has turned it off. Ask them
        for a new link.
      </BookingMessage>
    </BookingShell>
  );
}
