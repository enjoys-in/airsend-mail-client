/**
 * Warnings shown before a message goes out: things the writer probably did not mean.
 * Pure, so it can be tested without the composer.
 */

export interface SendCheckInput {
  subject: string;
  /** Text the writer typed (no quote, no signature). */
  bodyText: string;
  attachmentCount: number;
  /** Raw recipients: "a@b.c" or "Name <a@b.c>". */
  recipients: string[];
  /** Sender address. */
  from: string;
  /** Domains that count as internal (the sender's own, the organisation's). */
  internalDomains?: string[];
  /** AI text still marked as not reviewed. */
  hasUnreviewedAi?: boolean;
  /** Attachments and inline images still uploading. */
  uploading?: number;
}

export type SendWarning =
  | { kind: "attachment" }
  | { kind: "subject" }
  | { kind: "external"; domains: string[] }
  | { kind: "ai" }
  | { kind: "uploading"; count: number };

/** Words that usually mean a file should be attached (English, plus the common short forms). */
const ATTACHMENT_HINT =
  /\b(attach(ed|ing|ment|ments)?|enclosed|enclosing|pfa|find\s+(the\s+)?(file|document|pdf|invoice|report)s?\s+(below|here)|see\s+(the\s+)?attached|i(['’]ve| have)\s+(included|added)\s+(the\s+)?(file|document|pdf|spreadsheet|screenshot)s?)\b/i;

export const addressOf = (raw: string) => {
  const m = /<([^<>\s]+@[^<>\s]+)>\s*$/.exec(raw.trim());
  return (m ? m[1] : raw.trim()).toLowerCase();
};
export const domainOf = (address: string) => addressOf(address).split("@")[1] ?? "";

/** True when `domain` is `base` or one of its subdomains. */
const within = (domain: string, base: string) => domain === base || domain.endsWith(`.${base}`);

/** Addresses among `recipients` outside the sender's own domain and the organisation's, each once. */
export function externalRecipients(recipients: string[], from: string, internalDomains: string[] = []): string[] {
  const own = [domainOf(from), ...internalDomains].map((d) => d.toLowerCase()).filter(Boolean);
  if (own.length === 0) return [];
  return [...new Set(recipients.map(addressOf))].filter((address) => {
    const domain = domainOf(address);
    return domain !== "" && !own.some((o) => within(domain, o));
  });
}

export function sendWarnings(input: SendCheckInput): SendWarning[] {
  const warnings: SendWarning[] = [];
  if (input.uploading && input.uploading > 0) warnings.push({ kind: "uploading", count: input.uploading });
  if (input.attachmentCount === 0 && ATTACHMENT_HINT.test(input.bodyText)) warnings.push({ kind: "attachment" });
  if (!input.subject.trim()) warnings.push({ kind: "subject" });

  const external = new Set(externalRecipients(input.recipients, input.from, input.internalDomains).map(domainOf));
  if (external.size) warnings.push({ kind: "external", domains: [...external].sort() });
  if (input.hasUnreviewedAi) warnings.push({ kind: "ai" });
  return warnings;
}

export function describeWarning(w: SendWarning): string {
  switch (w.kind) {
    case "attachment":
      return "The message mentions an attachment, but nothing is attached.";
    case "subject":
      return "The message has no subject.";
    case "external":
      return `It goes outside your organisation, to ${w.domains.slice(0, 3).join(", ")}${w.domains.length > 3 ? ` and ${w.domains.length - 3} more` : ""}.`;
    case "ai":
      return "It contains AI-written text you have not accepted yet.";
    case "uploading":
      return `${w.count} file${w.count === 1 ? " is" : "s are"} still uploading and would be left out.`;
  }
}
