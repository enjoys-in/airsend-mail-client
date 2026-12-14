import type { PresenceStatus } from "./chat-types";

const LABELS: Record<PresenceStatus, string> = {
  online: "Available",
  idle: "Idle",
  away: "Away",
  busy: "Busy",
  dnd: "Do not disturb",
  offline: "Offline",
  in_call: "In a call",
  in_meeting: "In a meeting",
};

const DOTS: Record<PresenceStatus, string> = {
  online: "bg-emerald-500",
  idle: "bg-yellow-500",
  away: "bg-amber-400",
  busy: "bg-rose-500",
  dnd: "bg-red-500",
  offline: "bg-slate-400",
  in_call: "bg-red-500",
  in_meeting: "bg-rose-500",
};

export function isPresenceStatus(value: unknown): value is PresenceStatus {
  return typeof value === "string" && value in LABELS;
}

export function presenceLabel(status: string | undefined | null): string {
  return isPresenceStatus(status) ? LABELS[status] : LABELS.offline;
}

export function presenceDot(status: string | undefined | null): string {
  return isPresenceStatus(status) ? DOTS[status] : DOTS.offline;
}

export function isBusyStatus(status: string | undefined | null): boolean {
  return status === "busy" || status === "dnd" || status === "in_call" || status === "in_meeting";
}

export function isAutoStatus(status: string | undefined | null): boolean {
  return status === "in_call" || status === "in_meeting";
}

/**
 * Derive an active Out-of-Office custom status string from `account_settings.vacationSender`.
 * Returns `null` when disabled or outside the configured `startDate`–`endDate` range.
 */
export function getActiveOutOfOfficeStatus(vacationSender: unknown, nowMs = Date.now()): string | null {
  if (!vacationSender || typeof vacationSender !== "object") return null;
  const v = vacationSender as Record<string, any>;
  if (!v.enabled) return null;

  const rawStart = v.startDate || v.ON_NEW_MESSAGE?.startDate || "";
  const rawEnd = v.endDate || v.ON_NEW_MESSAGE?.endDate || "";
  const rawMessage = v.message || v.ON_NEW_MESSAGE?.message || "";

  if (rawStart) {
    const start = new Date(rawStart);
    if (!Number.isNaN(start.getTime())) {
      start.setHours(0, 0, 0, 0);
      if (nowMs < start.getTime()) return null;
    }
  }

  let endDateObj: Date | null = null;
  if (rawEnd) {
    const end = new Date(rawEnd);
    if (!Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      if (nowMs > end.getTime()) return null;
      endDateObj = end;
    }
  }

  const normalizedMsg = String(rawMessage).replace(/\s+/g, " ").trim();
  if (normalizedMsg) {
    const shortMsg = normalizedMsg.length > 80 ? `${normalizedMsg.slice(0, 77)}...` : normalizedMsg;
    return `Out of Office: ${shortMsg}`;
  }
  if (endDateObj) {
    return `Out of Office (until ${endDateObj.toLocaleDateString([], { month: "short", day: "numeric" })})`;
  }
  return "Out of Office";
}
