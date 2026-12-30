/**
 * Swipe actions on mail rows (touch screens): swipe a row right or left to act on it without opening it. The user
 * picks each direction's action in Settings, Appearance (personalization.swipe_actions, synced with the account, so
 * the desktop and phone apps can read the same choice). Mouse users keep the hover buttons.
 *
 * No React here, so the rules run under the unit tests (swipe-actions.test.ts).
 */

export const SWIPE_ACTIONS = [
  "archive",
  "delete",
  "read",
  "star",
  "pin",
  "important",
  "snooze",
  "move",
  "spam",
  "none",
] as const;
export type SwipeAction = (typeof SWIPE_ACTIONS)[number];

export interface SwipeSettings {
  /** Swiping the row to the right (the action shows on its left). */
  right: SwipeAction;
  /** Swiping the row to the left (the action shows on its right). */
  left: SwipeAction;
}

export const DEFAULT_SWIPE: SwipeSettings = { right: "archive", left: "delete" };

export const SWIPE_ACTION_LABELS: Record<SwipeAction, string> = {
  archive: "Archive",
  delete: "Delete",
  read: "Mark as read / unread",
  star: "Star / unstar",
  pin: "Pin / unpin",
  important: "Important / not important",
  snooze: "Snooze",
  move: "Move to folder",
  spam: "Report spam",
  none: "None",
};

const readAction = (value: unknown, fallback: SwipeAction): SwipeAction =>
  typeof value === "string" && (SWIPE_ACTIONS as readonly string[]).includes(value) ? (value as SwipeAction) : fallback;

/** The stored choice (personalization.swipe_actions), with the defaults for what is missing or unknown. */
export function readSwipeSettings(value: unknown): SwipeSettings {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return { right: readAction(v.right, DEFAULT_SWIPE.right), left: readAction(v.left, DEFAULT_SWIPE.left) };
}

/** The row as a swipe sees it: what a toggle turns it into. */
export interface SwipeRow {
  unread: boolean;
  is_starred?: boolean;
  is_pinned?: boolean;
  is_important?: boolean;
}

/** What a swipe does to this row: the mail action it sends (mail-actions.runMailAction) and what it says. */
export function swipeEffect(action: SwipeAction, row: SwipeRow): { action: string; label: string } | null {
  switch (action) {
    case "archive":
      return { action: "archive", label: "Archive" };
    case "delete":
      return { action: "delete", label: "Delete" };
    case "read":
      return row.unread ? { action: "mark_as_read", label: "Read" } : { action: "mark_as_unread", label: "Unread" };
    case "star":
      return row.is_starred ? { action: "unstar", label: "Unstar" } : { action: "star", label: "Star" };
    case "pin":
      return row.is_pinned ? { action: "unpin", label: "Unpin" } : { action: "pin", label: "Pin" };
    case "important":
      return row.is_important
        ? { action: "unimportance", label: "Not important" }
        : { action: "importance", label: "Important" };
    case "snooze":
      return { action: "snooze", label: "Snooze" };
    case "move":
      return { action: "move", label: "Move" };
    case "spam":
      return { action: "spam", label: "Spam" };
    default:
      return null;
  }
}

/** The color under the row as it slides (light and dark). */
export const SWIPE_TONES: Record<SwipeAction, string> = {
  archive: "bg-emerald-600 text-white",
  delete: "bg-red-600 text-white",
  read: "bg-blue-600 text-white",
  star: "bg-amber-500 text-white",
  pin: "bg-sky-600 text-white",
  important: "bg-indigo-600 text-white",
  snooze: "bg-violet-600 text-white",
  move: "bg-slate-600 text-white",
  spam: "bg-orange-600 text-white",
  none: "bg-muted text-muted-foreground",
};

/** Movement before a touch counts as a swipe or a scroll. */
export const SWIPE_SLOP_PX = 10;

/** How far a row must slide for its action to run: a share of the row's width, and at least this many pixels. */
const COMMIT_SHARE = 0.35;
const COMMIT_MIN_PX = 80;

/** Whether letting go after sliding `dx` pixels on a row `width` wide runs the action (else the row springs back). */
export function swipeCommits(dx: number, width: number): boolean {
  return Math.abs(dx) >= Math.max(COMMIT_MIN_PX, width * COMMIT_SHARE);
}

/** The direction a slide of `dx` pixels runs: right for a positive slide. */
export const swipeDirection = (dx: number): keyof SwipeSettings => (dx > 0 ? "right" : "left");
