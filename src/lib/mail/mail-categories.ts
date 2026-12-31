/**
 * Inbox categories (Primary, Promotions, Social, Updates), as the API stores them: a "category:<name>" tag on the
 * mail, worked out from its headers when it arrived, or later by its backfill, or by the mailbox's sender rule (apiv2
 * MailCategory). "category:primary" (or no category tag) is Primary. Label paths are [a-z0-9_-] only, so a category
 * tag is never taken for a label. "list:unsubscribe" marks mail with an unsubscribe link (the row's chip).
 *
 * How the web app shows them is the user's choice (folders_settings.inbox_categories): chips on the mail rows
 * (default), tabs above the inbox, or nothing.
 *
 * No React and no Dexie here, so the rules run under the unit tests (mail-categories.test.ts).
 */

export const MAIL_CATEGORIES = ["primary", "promotions", "social", "updates"] as const;
export type MailCategory = (typeof MAIL_CATEGORIES)[number];

export const CATEGORY_TAG_PREFIX = "category:";
/** A mail with a List-Unsubscribe header (apiv2 MailCategory.UNSUBSCRIBE_TAG). */
export const UNSUBSCRIBE_TAG = "list:unsubscribe";
export const canUnsubscribe = (tags: readonly string[] | null | undefined) => (tags ?? []).includes(UNSUBSCRIBE_TAG);
/**
 * A mail that passed DMARC when it arrived (apiv2 MailCategory.DMARC_PASS_TAG): the From domain publishes DMARC and
 * the server's own DKIM or SPF check passed, aligned with it. The verified tick next to the sender; never in spam.
 */
export const DMARC_PASS_TAG = "auth:dmarc-pass";
export const isVerifiedSender = (tags: readonly string[] | null | undefined, inSpam = false) =>
  !inSpam && (tags ?? []).includes(DMARC_PASS_TAG);

export const CATEGORY_LABELS: Record<MailCategory, string> = {
  primary: "Primary",
  promotions: "Promotions",
  social: "Social",
  updates: "Updates",
};

/**
 * Chip colors (light and dark). Primary has no chip. Tailwind 3 only has opacity steps of 5 (bg-x/10, /15): a /12 or
 * /14 is never generated and the chip loses its background.
 */
export const CATEGORY_CHIP_CLASSES: Record<Exclude<MailCategory, "primary">, string> = {
  promotions:
    "bg-emerald-500/10 text-emerald-700 ring-emerald-600/25 dark:bg-emerald-400/15 dark:text-emerald-300 dark:ring-emerald-400/30",
  social: "bg-sky-500/10 text-sky-700 ring-sky-600/25 dark:bg-sky-400/15 dark:text-sky-300 dark:ring-sky-400/30",
  updates: "bg-amber-500/10 text-amber-700 ring-amber-600/25 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/30",
};

/** The category of a mail from its tags. */
export function categoryOf(tags: readonly string[] | null | undefined): MailCategory {
  for (const tag of tags ?? []) {
    if (typeof tag !== "string" || !tag.startsWith(CATEGORY_TAG_PREFIX)) continue;
    const name = tag.slice(CATEGORY_TAG_PREFIX.length);
    if (name !== "primary" && (MAIL_CATEGORIES as readonly string[]).includes(name)) return name as MailCategory;
  }
  return "primary";
}

/** The tags with the category replaced (labels kept): what the API stores after POST /mail-category (Primary too). */
export function withCategory(tags: readonly string[] | null | undefined, category: MailCategory): string[] {
  const kept = (tags ?? []).filter((t) => typeof t !== "string" || !t.startsWith(CATEGORY_TAG_PREFIX));
  return [...kept, `${CATEGORY_TAG_PREFIX}${category}`];
}

export function readCategory(value: unknown): MailCategory {
  return typeof value === "string" && (MAIL_CATEGORIES as readonly string[]).includes(value) ? (value as MailCategory) : "primary";
}

// ─── How they show: the user's setting ───

/** off: nothing; chips: a chip on each row (default); tabs: tabs above the inbox, which filter it. */
export type CategoryMode = "off" | "chips" | "tabs";

export const CATEGORY_MODES: readonly CategoryMode[] = ["chips", "tabs", "off"];

export const CATEGORY_MODE_LABELS: Record<CategoryMode, string> = {
  chips: "Chips on mail",
  tabs: "Tabs above the inbox",
  off: "Off",
};

export function readCategoryMode(value: unknown): CategoryMode {
  return value === "off" || value === "tabs" || value === "chips" ? value : "chips";
}

/** The folder whose mail is sorted into categories. */
export const isCategorizedFolder = (folder: string | null | undefined) => (folder ?? "").toLowerCase() === "inbox";
