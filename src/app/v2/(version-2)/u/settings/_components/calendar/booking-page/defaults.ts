import type { BookingLocationType, BookingPage, BookingPageInput, WeeklyHours } from "@/lib/api/booking";
import { formatDuration, guestTimeZone } from "@/lib/booking-time";

export const DURATION_CHOICES = [15, 20, 30, 45, 60, 90, 120];

export const LOCATION_CHOICES: { value: BookingLocationType; label: string; valueLabel?: string; placeholder?: string; hint: string }[] = [
  { value: "airsend_meet", label: "AirSend Meet", hint: "A meeting link is made for each booking and sent with the invitation." },
  { value: "phone", label: "Phone call", valueLabel: "Phone number", placeholder: "+1 555 010 0100", hint: "Guests see this number once they have booked." },
  { value: "in_person", label: "In person", valueLabel: "Address", placeholder: "Street, city", hint: "Shown on the page and in the invitation." },
  { value: "custom", label: "Custom", valueLabel: "Location or link", placeholder: "https://… or instructions", hint: "Any place or link: Zoom, Google Meet, a room name." },
];

const minutesLabel = (m: number) => (m === 0 ? "None" : m < 60 ? `${m} min` : m % 1440 === 0 ? `${m / 1440} day${m === 1440 ? "" : "s"}` : formatDuration(m));

const options = (values: number[], label: (n: number) => string) => values.map((v) => ({ value: String(v), label: label(v) }));

/** The choices, plus the page's own value when it is not one of them. */
export function withValue(list: { value: string; label: string }[], value: number, label: (n: number) => string) {
  return list.some((o) => o.value === String(value)) ? list : [...list, { value: String(value), label: label(value) }].sort((a, b) => Number(a.value) - Number(b.value));
}

export const BUFFER_LABEL = minutesLabel;
export const BUFFER_OPTIONS = options([0, 5, 10, 15, 30, 45, 60], minutesLabel);

export const NOTICE_LABEL = minutesLabel;
export const NOTICE_OPTIONS = options([0, 30, 60, 120, 240, 480, 720, 1440, 2880, 10080], minutesLabel);

export const DAYS_LABEL = (d: number) => `${d} days`;
export const MAX_DAYS_OPTIONS = options([7, 14, 30, 60, 90, 180, 365], DAYS_LABEL);

export const NINE_TO_FIVE = [{ start: "09:00", end: "17:00" }];

export const defaultWeeklyHours = (): WeeklyHours => ({
  mon: [...NINE_TO_FIVE],
  tue: [...NINE_TO_FIVE],
  wed: [...NINE_TO_FIVE],
  thu: [...NINE_TO_FIVE],
  fri: [...NINE_TO_FIVE],
  sat: [],
  sun: [],
});

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

/** "Jane Doe" / "jane.doe@x.com" → "jane-doe". */
export function slugify(source: string): string {
  return source
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/@.*$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export function slugProblem(slug: string): string | null {
  if (!slug) return "Choose a link name.";
  if (slug.length < 3) return "Use at least 3 characters.";
  if (slug.length > 40) return "Use at most 40 characters.";
  if (!SLUG_RE.test(slug)) return "Use lowercase letters, numbers and hyphens, starting and ending with a letter or number.";
  return null;
}

export function defaultBookingInput(name?: string | null, email?: string | null): BookingPageInput {
  const base = slugify(name || "") || slugify(email || "") || "meet";
  return {
    slug: base.length >= 3 ? base : `${base}-meet`,
    title: "30 minute meeting",
    description: "",
    durations: [30],
    default_duration: 30,
    timezone: guestTimeZone(),
    weekly_hours: defaultWeeklyHours(),
    buffer_minutes: 0,
    min_notice_minutes: 240,
    max_days_ahead: 60,
    location_type: "airsend_meet",
    location_value: "",
    enabled: true,
  };
}

export function toInput(page: BookingPage): BookingPageInput {
  const { id: _id, created_at: _c, updated_at: _u, ...rest } = page;
  const empty = { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] } as WeeklyHours;
  return {
    ...rest,
    description: rest.description ?? "",
    location_value: rest.location_value ?? "",
    durations: rest.durations?.length ? [...rest.durations].sort((a, b) => a - b) : [rest.default_duration || 30],
    weekly_hours: { ...empty, ...(rest.weekly_hours ?? {}) },
  };
}
