/** The vacation window's bounds as the API takes them and as the date pickers show them. No I/O. */

/** A picked day as the window's start (local midnight) or end (local 23:59:59.999), ISO 8601 with the offset. */
export function vacationBound(day: Date, end: boolean): string {
  const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), end ? 23 : 0, end ? 59 : 0, end ? 59 : 0, end ? 999 : 0);
  const offset = -d.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const pad = (n: number, size = 2) => String(Math.abs(n)).padStart(size, "0");
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `.${pad(d.getMilliseconds(), 3)}${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`
  );
}

/** A stored bound as the day it falls on here ("YYYY-MM-DD" is that calendar day; "" is none). */
export function vacationDay(value: string | null | undefined): Date | undefined {
  if (!value?.trim()) return undefined;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : new Date(time);
}
