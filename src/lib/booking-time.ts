// Time helpers for booking pages: time zones, calendar-day keys ("YYYY-MM-DD") and formatting in a given zone.
// Calendar days are handled as plain dates (UTC midnight), so the month grid never shifts with the viewer's zone.

const FALLBACK_ZONES = [
  "UTC", "Pacific/Honolulu", "America/Anchorage", "America/Los_Angeles", "America/Denver", "America/Chicago",
  "America/New_York", "America/Sao_Paulo", "Europe/London", "Europe/Paris", "Europe/Berlin", "Africa/Cairo",
  "Europe/Moscow", "Asia/Dubai", "Asia/Karachi", "Asia/Kolkata", "Asia/Dhaka", "Asia/Bangkok", "Asia/Singapore",
  "Asia/Shanghai", "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland",
];

export function guestTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

let zoneCache: string[] | null = null;

/** Every IANA zone the browser knows (UTC first). */
export function timeZones(): string[] {
  if (zoneCache) return zoneCache;
  let list: string[] = [];
  try {
    list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
  } catch {
    list = [];
  }
  if (list.length === 0) list = FALLBACK_ZONES;
  zoneCache = ["UTC", ...list.filter((z) => z !== "UTC")];
  return zoneCache;
}

/** "GMT+5:30" for the zone at that moment. */
export function tzOffsetLabel(tz: string, at: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName");
    return part?.value ?? "";
  } catch {
    return "";
  }
}

/** "Asia/Kolkata" → "Kolkata", "America/Argentina/Buenos_Aires" → "Buenos Aires". */
export function tzCity(tz: string): string {
  return (tz.split("/").pop() || tz).replace(/_/g, " ");
}

const keyFormatters = new Map<string, Intl.DateTimeFormat>();

/** The calendar day ("YYYY-MM-DD") an instant falls on in a zone. */
export function dateKeyInTz(at: string | Date, tz: string): string {
  let f = keyFormatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
    keyFormatters.set(tz, f);
  }
  const parts = f.formatToParts(typeof at === "string" ? new Date(at) : at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export const todayKey = (tz: string) => dateKeyInTz(new Date(), tz);

/** A calendar-day key as a UTC-midnight Date (for arithmetic only). */
export function keyToDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export const dateToKey = (d: Date) => d.toISOString().slice(0, 10);

export function addDaysToKey(key: string, days: number): string {
  const d = keyToDate(key);
  d.setUTCDate(d.getUTCDate() + days);
  return dateToKey(d);
}

/** Month as { year, month (0-11) }. */
export interface MonthRef {
  year: number;
  month: number;
}

export const monthOfKey = (key: string): MonthRef => {
  const d = keyToDate(key);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
};

export function shiftMonth({ year, month }: MonthRef, by: number): MonthRef {
  const d = new Date(Date.UTC(year, month + by, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

export function monthFirstKey({ year, month }: MonthRef): string {
  return dateToKey(new Date(Date.UTC(year, month, 1)));
}

export function monthLastKey({ year, month }: MonthRef): string {
  return dateToKey(new Date(Date.UTC(year, month + 1, 0)));
}

/** The grid of a month: leading blanks (null) for a week starting on the given weekday (0 = Sunday), then days. */
export function monthGrid(ref: MonthRef, weekStartsOn = 0): (string | null)[] {
  const first = new Date(Date.UTC(ref.year, ref.month, 1));
  const lead = (first.getUTCDay() - weekStartsOn + 7) % 7;
  const days = new Date(Date.UTC(ref.year, ref.month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(dateToKey(new Date(Date.UTC(ref.year, ref.month, d))));
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function monthLabel(ref: MonthRef, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(ref.year, ref.month, 1)),
  );
}

/** Short weekday names in grid order. */
export function weekdayLabels(weekStartsOn = 0, locale?: string): string[] {
  const f = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  // 2023-01-01 was a Sunday
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2023, 0, 1 + ((i + weekStartsOn) % 7)))));
}

/** The browser locale's first day of the week (0 = Sunday), Sunday when unknown. */
export function localeWeekStart(): number {
  try {
    const loc = new Intl.Locale(navigator.language) as Intl.Locale & {
      weekInfo?: { firstDay: number };
      getWeekInfo?: () => { firstDay: number };
    };
    const first = loc.getWeekInfo?.().firstDay ?? loc.weekInfo?.firstDay;
    return first ? first % 7 : 0;
  } catch {
    return 0;
  }
}

/** "9:30 AM" / "09:30" in the zone, by the browser locale. */
export function formatTime(at: string | Date, tz: string): string {
  return new Intl.DateTimeFormat(undefined, { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(
    typeof at === "string" ? new Date(at) : at,
  );
}

/** "Friday, January 1, 2027" in the zone. */
export function formatDateLong(at: string | Date, tz: string): string {
  return new Intl.DateTimeFormat(undefined, { timeZone: tz, weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(
    typeof at === "string" ? new Date(at) : at,
  );
}

/** "Fri, Jan 1" in the zone. */
export function formatDateShort(at: string | Date, tz: string): string {
  return new Intl.DateTimeFormat(undefined, { timeZone: tz, weekday: "short", month: "short", day: "numeric" }).format(
    typeof at === "string" ? new Date(at) : at,
  );
}

/** A calendar-day key as "Friday, January 1". */
export function formatDayKey(key: string): string {
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(keyToDate(key));
}

/** "30 min", "1 hr", "1 hr 30 min". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}
