/**
 * Fields the open mail's header and its details show, from the raw mail's header section. No React here
 * (header-fields.test.ts).
 *
 * - mailed-by, as Gmail shows it: the domain of the envelope sender, the Return-Path the receiving server stamped on
 *   top of the mail (the address bounces go to). Not the recipient's domain, which it used to show.
 * - reply-to: where a reply goes, the Reply-To addresses, else the sender's own.
 * - The sender as a name and an address, apart ("Mullayam Singh" and "mullayam@saveit.in"), which the header showed
 *   run together ("MullayamSingh<mullayam@saveit.in>").
 * - to / cc: every address of the To and Cc headers, names decoded (RFC 2047).
 * - mailing list: the List-Id a list or notification mail carries ("oraczen/scorpio-monorepo <scorpio-monorepo.oraczen.github.com>").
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

/** The Return-Path (envelope sender) address, lower case; null without the field or for the null sender "<>". */
export function returnPathAddress(raw: string | null | undefined): string | null {
  const value = field(raw, "return-path");
  const address = (/<([^<>]*)>/.exec(value)?.[1] ?? value).trim().toLowerCase();
  return address && ADDRESS.test(address) ? address : null;
}

/** The Reply-To addresses, lower case, once each; [] without the field. */
export function replyToAddresses(raw: string | null | undefined): string[] {
  const value = field(raw, "reply-to");
  const found = value.match(/[^\s@<>",;:]+@[^\s@<>",;:]+/g) ?? [];
  return [...new Set(found.map((a) => a.toLowerCase()).filter((a) => ADDRESS.test(a)))];
}

/** RFC 2047 encoded words (=?UTF-8?B?...?= / =?ISO-8859-1?Q?...?=) as text; anything that does not decode stays as it is. */
export function decodeEncodedWords(value: string): string {
  // Whitespace between two encoded words is not part of the text (RFC 2047 6.2)
  const joined = value.replace(/(=\?[^?]+\?[bBqQ]\?[^?]*\?=)\s+(?==\?)/g, "$1");
  return joined.replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (whole, charset: string, encoding: string, text: string) => {
    try {
      let bytes: Uint8Array;
      if (encoding.toUpperCase() === "B") {
        const binary = atob(text);
        bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      } else {
        const q = text.replace(/_/g, " ");
        const out: number[] = [];
        for (let i = 0; i < q.length; i++) {
          if (q[i] === "=" && /^[0-9a-fA-F]{2}$/.test(q.slice(i + 1, i + 3))) {
            out.push(parseInt(q.slice(i + 1, i + 3), 16));
            i += 2;
          } else out.push(q.charCodeAt(i));
        }
        bytes = Uint8Array.from(out);
      }
      return new TextDecoder(charset.replace(/\*.*$/, "").trim().toLowerCase()).decode(bytes);
    } catch {
      return whole;
    }
  });
}

/** Splits an address list at commas outside quotes, angle brackets and comments. */
function splitAddressList(value: string): string[] {
  const parts: string[] = [];
  let current = "", quoted = false, angle = 0, comment = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (c === "\\" && quoted) { current += c + (value[i + 1] ?? ""); i++; continue; }
    if (c === '"' && !angle && !comment) quoted = !quoted;
    else if (!quoted && c === "<") angle++;
    else if (!quoted && c === ">" && angle) angle--;
    else if (!quoted && c === "(") comment++;
    else if (!quoted && c === ")" && comment) comment--;
    if (c === "," && !quoted && !angle && !comment) { parts.push(current); current = ""; continue; }
    current += c;
  }
  parts.push(current);
  return parts.map((p) => p.trim()).filter(Boolean);
}

/**
 * The addresses of an address header (To, Cc) as "Name <address>" or "address", names decoded, groups' names
 * dropped ("undisclosed-recipients:;" gives nothing); [] without the field.
 */
export function headerAddresses(raw: string | null | undefined, name: "to" | "cc"): string[] {
  const value = decodeEncodedWords(field(raw, name)).replace(/[^:,"<>]*:(.*?);/g, "$1");
  return splitAddressList(value)
    .map((entry) => {
      const { name: display, address } = nameAndAddress(entry.replace(/\([^()]*\)/g, " ").trim());
      return ADDRESS.test(address) ? (display ? `${display} <${address}>` : address) : "";
    })
    .filter(Boolean);
}

/** The mailing list a mail came through (List-Id: 'name <list.id>'), as Gmail shows it; null without one. */
export function mailingList(raw: string | null | undefined): string | null {
  const value = decodeEncodedWords(field(raw, "list-id")).replace(/\s+/g, " ").trim();
  if (!value) return null;
  const id = /<([^<>]+)>/.exec(value)?.[1]?.trim();
  const label = value.replace(/<[^<>]*>/, "").trim().replace(/^"(.*)"$/, "$1").trim();
  if (!id) return value.slice(0, 200);
  return (label ? `${label} <${id}>` : id).slice(0, 200);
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
