/** How often the calendar is synced, as Settings → Calendar offers it, in minutes. */
export const CALENDAR_SYNC_OPTIONS = [
  { value: "1", label: "Every minute" },
  { value: "5", label: "Every 5 minutes" },
  { value: "15", label: "Every 15 minutes" },
] as const;

export const DEFAULT_CALENDAR_SYNC_MINUTES = 5;

/** The stored choice in minutes; 5 for an account that never chose, or holds a value no longer offered. */
export function calendarSyncMinutes(stored: unknown): number {
  const minutes = String(stored ?? "");
  return CALENDAR_SYNC_OPTIONS.some((option) => option.value === minutes)
    ? Number(minutes)
    : DEFAULT_CALENDAR_SYNC_MINUTES;
}
