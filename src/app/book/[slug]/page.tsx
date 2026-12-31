import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { privateMetadata } from "@/lib/meta/MetaTags";
import { loadPublicBooking } from "../_lib/load-public-booking";
import BookingClient from "./booking-client";

// A person's public booking page (/book/<slug>): no sign-in, kept out of search results. Loaded on the server: a link
// whose page or owner's mailbox does not exist answers 404 with the "not available" page (not-found.tsx), before any
// script runs. Only when cal-dev can't be reached from the server does the browser load it itself.

type Params = Promise<{ slug: string }>;

function slugOf(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const r = await loadPublicBooking(slugOf((await params).slug));
  if (r.state === "missing") return privateMetadata("Booking page not available");
  const name = r.state === "ready" ? r.owner.name?.trim() : "";
  return privateMetadata(name ? `Book a time with ${name}` : "Book a time");
}

export default async function BookingPage({ params }: { params: Params }) {
  const slug = slugOf((await params).slug);
  const r = await loadPublicBooking(slug);
  if (r.state === "missing") notFound();
  return <BookingClient slug={slug} initial={r.state === "ready" ? { page: r.page, owner: r.owner } : null} />;
}
