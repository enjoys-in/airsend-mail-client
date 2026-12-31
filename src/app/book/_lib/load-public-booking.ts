import { cache } from "react";
import type { PublicBookingOwner, PublicBookingPage } from "@/lib/api/booking";

// Server only: the public booking page as cal-dev serves it, asked while the page renders. cal-dev answers 404 when
// there is no such page, it is off, or its owner's mailbox may not have one (airsend-api: no such mailbox, not active,
// shared or guest, or booking turned off by the organization), and never says which.

export type PublicBookingLoad =
  | { state: "ready"; page: PublicBookingPage; owner: PublicBookingOwner }
  /** No page for this link, or its owner's mailbox does not exist or may not have one. */
  | { state: "missing" }
  /** cal-dev could not be asked from the server: the browser tries itself. */
  | { state: "unreachable" };

const TIMEOUT_MS = 4000;

/** One request per render: generateMetadata and the page share it. */
export const loadPublicBooking = cache(async (slug: string): Promise<PublicBookingLoad> => {
  const base = process.env.CALDEV_URL?.trim();
  if (!slug) return { state: "missing" };
  if (!base) return { state: "unreachable" };
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/api/public/booking/${encodeURIComponent(slug)}`, {
      headers: { Accept: "application/json" },
      cache: "no-store", // a mailbox removed or a page turned off stops opening at once
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 404 || res.status === 403 || res.status === 410) return { state: "missing" };
    if (!res.ok) return { state: "unreachable" };
    const body = (await res.json()) as { success?: boolean; result?: { page?: PublicBookingPage; owner?: PublicBookingOwner } };
    const page = body?.result?.page;
    const owner = body?.result?.owner;
    if (!body?.success || !page || !owner) return { state: "unreachable" };
    return { state: "ready", page, owner };
  } catch {
    return { state: "unreachable" };
  }
});
