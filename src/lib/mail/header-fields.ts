/**
 * Fields the open mail's header and its details show, from the raw mail's header section. No React here
 * (header-fields.test.ts).
 *
 * - mailed-by, as Gmail shows it: the domain of the envelope sender, the Return-Path the receiving server stamped on
 *   top of the mail (the address bounces go to). Not the recipient's domain, which it used to show.
 * - reply-to: where a reply goes, the Reply-To addresses, else the sender's own.
 * - The sender as a name and an address, apart ("Mullayam Singh" and "mullayam@saveit.in"), which the header showed
 *   run together ("MullayamSingh<mullayam@saveit.in>").
 */

const DOMAIN = /^[^.]+(\.[^.]+)+$/;
const ADDRESS = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/** The header section, folded lines joined. */
function headerSection(raw: string | null | undefined): string {
  const text = raw ?? "";
  const end = text.search(/\r?\n\r?\n/);
  return (end >= 0 ? text.slice(0, end) : text).replace(/\r?\n[ \t]+/g, " ");
}

/** The first `name:` field's value (the topmost one), or "". */
function field(raw: string | null | undefined, name: string): string {
  const match = new RegExp(`^${name}:[ \\t]*(.*)$`, "im").exec(headerSection(raw));
  return match?.[1]?.trim() ?? "";
}

/** The topmost Return-Path's domain; null without one, or for a null sender (<>). */
export function mailedByDomain(raw: string | null | undefined): string | null {
  const value = field(raw, "return-path");
  const address = /<([^<>]*)>/.exec(value)?.[1] ?? value;
  const domain = /@([^\s@<>"]+)\s*$/.exec(address.trim())?.[1]?.toLowerCase().replace(/\.+$/, "");
  return domain && DOMAIN.test(domain) ? domain : null;
}

/** The Reply-To addresses, lower case, once each; [] without the field. */
export function replyToAddresses(raw: string | null | undefined): string[] {
  const value = field(raw, "reply-to");
  const found = value.match(/[^\s@<>",;:]+@[^\s@<>",;:]+/g) ?? [];
  return [...new Set(found.map((a) => a.toLowerCase()).filter((a) => ADDRESS.test(a)))];
}

/** Whether the mail is from `email` (the signed-in account): its From address, any case. */
export function isFromAddress(from: string | null | undefined, email: string | null | undefined): boolean {
  const own = (email ?? "").trim().toLowerCase();
  return own !== "" && nameAndAddress(from).address.trim().toLowerCase() === own;
}

/** "Name <a@b.com>", '"Name" <a@b.com>', "<a@b.com>" or "a@b.com" as its name ("" when none) and address. */
export function nameAndAddress(value: string | null | undefined): { name: string; address: string } {
  const text = (value ?? "").trim();
  const angled = /^(.*?)<([^<>]+)>\s*$/.exec(text);
  if (angled) {
    const name = angled[1].trim().replace(/^"(.*)"$/, "$1").trim();
    const address = angled[2].trim();
    return { name: name === address ? "" : name, address };
  }
  return { name: "", address: text };
}
