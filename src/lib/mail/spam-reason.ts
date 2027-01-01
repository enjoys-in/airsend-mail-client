// ============================================================================
// Why a mail is in Spam, for the banner over an opened spam mail ("Why is this
// message in spam?"). No I/O, no React.
//
// The blocked list (GET /blocked-senders, account_settings.blocked_sent_domain)
// says it first: intake files a blocked sender's mail to spam quietly. Else the
// reason intake stored on the mail (spam_info: the spam filter's verdict, with
// its tags) is read, when the mail has one.
// ============================================================================

import { canonicalSystemPath } from "./mailbox-aliases";

/** What intake recorded about the spam check (mails_data.spam_info), as the list and thread payloads carry it. */
export interface MailSpamInfo {
  score?: number;
  /** The scored tags, e.g. { SPF_FAIL: 2.5 } */
  tags?: Record<string, number>;
  isSpam?: boolean;
  /** "blocked" (a blocked sender), "allowed", or the filter's: "deliver", "spam", "reject", "discard" */
  action?: string;
  summary?: string;
}

export type SpamReason =
  /** The From address is on the blocked list; `entry` is the list's own entry (to unblock it) */
  | { kind: "blocked_sender"; address: string; entry: string }
  /** Its domain is on the blocked list */
  | { kind: "blocked_domain"; address: string; domain: string; entry: string }
  /** In Spam otherwise (the filter, a rule or the user); `details` are what intake stored, when it did */
  | { kind: "marked"; address: string; details: string[] };

/** The address of a From value ("Name <a@b.com>" or "a@b.com"), lower-cased; "" when there is none. */
export function fromAddress(from: string | null | undefined): string {
  const value = String(from ?? "");
  return (value.match(/<([^<>\s]+@[^<>\s]+)>/)?.[1] ?? value.match(/[^\s<>"]+@[^\s<>"]+/)?.[0] ?? "").trim().toLowerCase();
}

/** An entry as the server compares it: lower-cased, a legacy "@example.com" counts as "example.com". */
function normalEntry(entry: unknown): string {
  return String(entry ?? "").trim().toLowerCase().replace(/^@+/, "");
}

/**
 * The blocked-list entry that covers this sender, as intake matches it (apiv2 BlockedSenderEntry.entryMatches): an
 * address matches only itself, a domain every address at exactly that domain (not its subdomains). The address
 * wins over its domain, as it is the one to unblock first.
 */
export function blockedEntryFor(
  blocked: readonly unknown[] | null | undefined,
  address: string,
): { scope: "sender" | "domain"; entry: string } | null {
  const sender = address.trim().toLowerCase();
  const at = sender.lastIndexOf("@");
  if (at <= 0) return null;
  const domain = sender.slice(at + 1);
  const list = (blocked ?? []).filter((e): e is string => typeof e === "string");
  const own = list.find((e) => normalEntry(e) === sender);
  if (own) return { scope: "sender", entry: own };
  const whole = list.find((e) => !normalEntry(e).includes("@") && normalEntry(e) === domain);
  return whole ? { scope: "domain", entry: whole } : null;
}

/** Tags of the spam filter's verdict (SpamScoreEngine, the intake's auth results) with a reason worth telling. */
const TAG_REASONS: [tags: string[], text: string][] = [
  [["SPF_FAIL"], "It failed the sender domain's SPF check."],
  [["SPF_SOFTFAIL"], "It did not pass the sender domain's SPF check (soft fail)."],
  [["DKIM_REJECT", "DKIM_PERMFAIL"], "Its DKIM signature did not verify."],
];

/** What intake stored about a mail's spam check, as sentences; none when it stored nothing worth telling. */
export function spamDetails(info: MailSpamInfo | null | undefined): string[] {
  if (!info || typeof info !== "object") return [];
  // Filed while its sender was blocked, since unblocked
  if (info.action === "blocked") return ["Its sender was blocked when it arrived."];
  const details: string[] = [];
  if (info.isSpam === true || info.action === "spam" || info.action === "reject") {
    details.push("Our spam filter flagged it as likely spam.");
  }
  const tags = info.tags && typeof info.tags === "object" ? info.tags : {};
  for (const [names, text] of TAG_REASONS) {
    if (names.some((n) => n in tags)) details.push(text);
  }
  return details;
}

/**
 * Why this mail is in Spam; null when it is not in Spam. `folder` is the mail's own folder (Spam under any of its
 * names, e.g. Junk), `blocked` the mailbox's blocked list, `spamInfo` what intake stored on the mail.
 */
export function spamReason(input: {
  from: string | null | undefined;
  folder: string | null | undefined;
  blocked: readonly unknown[] | null | undefined;
  spamInfo?: MailSpamInfo | null;
}): SpamReason | null {
  if (canonicalSystemPath(input.folder) !== "spam") return null;
  const address = fromAddress(input.from);
  const hit = address ? blockedEntryFor(input.blocked, address) : null;
  if (hit?.scope === "sender") return { kind: "blocked_sender", address, entry: hit.entry };
  if (hit?.scope === "domain") return { kind: "blocked_domain", address, domain: address.slice(address.lastIndexOf("@") + 1), entry: hit.entry };
  return { kind: "marked", address, details: spamDetails(input.spamInfo) };
}

/** Whether a mail is in Spam (its own folder, else the folder on screen): it shows the warning avatar, never a logo. */
export function isSpamFolder(...folders: (string | null | undefined)[]): boolean {
  return folders.some((f) => canonicalSystemPath(f) === "spam");
}
