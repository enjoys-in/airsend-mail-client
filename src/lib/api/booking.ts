// ============================================================================
// Booking pages (cal-dev): a person's public "book a time with me" page.
//
// Owner calls go through caldevInstance (it carries the sign-in). The guest page and the manage page call the public
// routes with a plain axios instance on the same base URL that never sends credentials (withCredentials: false, no
// Authorization, no tenant header). Every cal-dev answer is the envelope
//   { success, message, result, error?: { details } }
// and is unwrapped in one place: `unwrap` for answers, `toBookingError` for failures.
// ============================================================================

import axios, { type AxiosResponse } from "axios";
import { caldevInstance } from "./api.instance";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export const WEEKDAYS: readonly Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export interface TimeRange {
  /** "HH:MM", 24h */
  start: string;
  end: string;
}

export type WeeklyHours = Record<Weekday, TimeRange[]>;

export type BookingLocationType = "airsend_meet" | "phone" | "in_person" | "custom";

export interface BookingPage {
  id: string;
  slug: string;
  title: string;
  description: string;
  durations: number[];
  default_duration: number;
  timezone: string;
  weekly_hours: WeeklyHours;
  buffer_minutes: number;
  min_notice_minutes: number;
  max_days_ahead: number;
  location_type: BookingLocationType;
  location_value: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

/** What PUT /api/booking/page takes. */
export type BookingPageInput = Omit<BookingPage, "id" | "created_at" | "updated_at">;

export interface Booking {
  id: string;
  page_slug: string;
  guest_name: string;
  guest_email: string;
  notes: string;
  start: string;
  end: string;
  status: "confirmed" | "cancelled";
  event_uid: string;
  meeting_url?: string;
  created_at: string;
  cancelled_at?: string;
}

export interface PublicBookingPage {
  slug: string;
  title: string;
  description: string;
  durations: number[];
  default_duration: number;
  timezone: string;
  location_type: BookingLocationType;
  location_label: string;
  min_notice_minutes: number;
  max_days_ahead: number;
}

export interface PublicBookingOwner {
  name: string;
  avatar_url?: string;
}

export interface SlotDay {
  /** "YYYY-MM-DD" in the requested time zone */
  date: string;
  /** RFC 3339 UTC starts */
  slots: string[];
}

export interface BookedSlot {
  id: string;
  start: string;
  end: string;
  title: string;
  location: string;
  meeting_url?: string;
}

export interface ManagedBooking {
  booking: Booking;
  page: { slug: string; title: string; timezone: string; durations: number[] };
}

// ---------------------------------------------------------------------------
// Envelope + errors
// ---------------------------------------------------------------------------

interface Envelope<T> {
  success: boolean;
  message: string;
  result: T;
  error?: { details?: string };
}

/** A failed cal-dev call: the HTTP status (0 = no answer) and the message to show. */
export class BookingApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "BookingApiError";
  }
}

function unwrap<T>(res: AxiosResponse<Envelope<T>>): T {
  const body = res.data;
  if (!body || body.success === false) {
    throw new BookingApiError(body?.error?.details || body?.message || "Something went wrong", res.status);
  }
  return body.result;
}

/** Any failure (axios or envelope) as a BookingApiError with cal-dev's message. */
export function toBookingError(err: unknown): BookingApiError {
  if (err instanceof BookingApiError) return err;
  if (axios.isAxiosError(err)) {
    const status = err.response?.status ?? 0;
    const body = err.response?.data as Partial<Envelope<unknown>> | undefined;
    const message =
      body?.error?.details ||
      body?.message ||
      (status === 0 ? "Can't reach the server. Check your connection and try again." : "Something went wrong");
    return new BookingApiError(message, status);
  }
  return new BookingApiError(err instanceof Error ? err.message : "Something went wrong", 0);
}

async function call<T>(request: Promise<AxiosResponse<Envelope<T>>>): Promise<T> {
  try {
    return unwrap(await request);
  } catch (err) {
    throw toBookingError(err);
  }
}

// ---------------------------------------------------------------------------
// Owner (signed in)
// ---------------------------------------------------------------------------

export const DEFAULT_BOOKING_URL_BASE = "https://airsend.in/book/";

/** Settings › Calendar, scrolled to the booking page section. */
export const BOOKING_SETTINGS_HREF = "/v2/u/settings?section=booking-page#calendar";

/** The signed-in person's link, cached briefly for the toolbar and the composer (link null = no page). */
let ownLink: { link: { url: string; enabled: boolean } | null; at: number } | null = null;
const LINK_TTL = 60_000;

export function bookingUrl(base: string, slug: string): string {
  return `${base.endsWith("/") ? base : `${base}/`}${encodeURIComponent(slug)}`;
}

export async function getBookingPage(): Promise<{ page: BookingPage | null; booking_url_base: string }> {
  const r = await call(caldevInstance.get<Envelope<{ page: BookingPage | null; booking_url_base: string }>>("/api/booking/page"));
  const base = r?.booking_url_base || DEFAULT_BOOKING_URL_BASE;
  const page = r?.page ?? null;
  ownLink = { link: page ? { url: bookingUrl(base, page.slug), enabled: page.enabled } : null, at: Date.now() };
  return { page, booking_url_base: base };
}

export async function saveBookingPage(input: BookingPageInput, urlBase = DEFAULT_BOOKING_URL_BASE): Promise<BookingPage> {
  const r = await call(caldevInstance.put<Envelope<{ page: BookingPage }>>("/api/booking/page", input));
  ownLink = { link: { url: bookingUrl(urlBase, r.page.slug), enabled: r.page.enabled }, at: Date.now() };
  return r.page;
}

/**
 * The signed-in person's booking link, or null when they have no page. A page that is off still has its link (the
 * guest sees "not available"); the caller decides whether to warn.
 */
export async function getMyBookingLink(): Promise<{ url: string; enabled: boolean } | null> {
  if (ownLink && Date.now() - ownLink.at < LINK_TTL) return ownLink.link;
  await getBookingPage();
  return ownLink?.link ?? null;
}

export async function checkSlugAvailable(slug: string, signal?: AbortSignal): Promise<{ available: boolean; reason?: string }> {
  return call(
    caldevInstance.get<Envelope<{ available: boolean; reason?: string }>>("/api/booking/slug-available", { params: { slug }, signal }),
  );
}

export async function listBookings(scope: "upcoming" | "past" = "upcoming"): Promise<Booking[]> {
  const r = await call(caldevInstance.get<Envelope<{ bookings: Booking[] }>>("/api/booking/bookings", { params: { scope } }));
  return r?.bookings ?? [];
}

export async function cancelBooking(id: string, reason?: string): Promise<Booking> {
  const r = await call(
    caldevInstance.post<Envelope<{ booking: Booking }>>(`/api/booking/bookings/${encodeURIComponent(id)}/cancel`, reason ? { reason } : {}),
  );
  return r.booking;
}

// ---------------------------------------------------------------------------
// Public (no sign-in, no credentials)
// ---------------------------------------------------------------------------

let publicClient: ReturnType<typeof axios.create> | null = null;

/** Same base URL as caldevInstance, but no cookies, no Authorization and no tenant header. */
function publicApi() {
  if (!publicClient) {
    publicClient = axios.create({
      baseURL: caldevInstance.defaults.baseURL,
      withCredentials: false,
      headers: { Accept: "application/json", "Content-Type": "application/json" },
    });
  }
  return publicClient;
}

const slugPath = (slug: string) => `/api/public/booking/${encodeURIComponent(slug)}`;

export async function getPublicBookingPage(slug: string): Promise<{ page: PublicBookingPage; owner: PublicBookingOwner }> {
  return call(publicApi().get<Envelope<{ page: PublicBookingPage; owner: PublicBookingOwner }>>(slugPath(slug)));
}

export async function getPublicSlots(
  slug: string,
  params: { duration: number; from: string; to: string; tz: string },
  signal?: AbortSignal,
): Promise<{ timezone: string; days: SlotDay[] }> {
  const r = await call(publicApi().get<Envelope<{ timezone: string; days: SlotDay[] }>>(`${slugPath(slug)}/slots`, { params, signal }));
  return { timezone: r?.timezone || params.tz, days: r?.days ?? [] };
}

export async function bookSlot(
  slug: string,
  body: { start: string; duration: number; name: string; email: string; notes?: string; tz?: string },
): Promise<{ booking: BookedSlot; manage_url: string }> {
  return call(publicApi().post<Envelope<{ booking: BookedSlot; manage_url: string }>>(`${slugPath(slug)}/book`, body));
}

export async function getManagedBooking(token: string): Promise<ManagedBooking> {
  return call(publicApi().get<Envelope<ManagedBooking>>("/api/public/booking/manage", { params: { token } }));
}

export async function cancelManagedBooking(token: string, reason?: string): Promise<Booking> {
  const r = await call(
    publicApi().post<Envelope<{ booking: Booking }>>("/api/public/booking/manage/cancel", reason ? { token, reason } : { token }),
  );
  return r.booking;
}

export async function rescheduleManagedBooking(token: string, start: string): Promise<Booking> {
  const r = await call(publicApi().post<Envelope<{ booking: Booking }>>("/api/public/booking/manage/reschedule", { token, start }));
  return r.booking;
}
