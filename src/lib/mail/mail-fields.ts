// ============================================================================
// {{field}} placeholders of templates and mail merges, as the API reads them
// (apiv2 MailTemplating.pure.ts): {{firstName}} or {{city|your area}}; names
// match without regard to case, spaces, "-" and "_". The server fills a mail
// merge; the composer fills what it knows about the first recipient and
// leaves the rest for the writer.
// ============================================================================

const PLACEHOLDER = /\{\{\s*([A-Za-z][A-Za-z0-9 _-]{0,63}?)\s*(?:\|([^{}]{0,200}))?\}\}/g;

export const fieldKey = (name: string) => String(name ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "");

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * `text` with the placeholders whose field has a value in `fields` filled (escaped in HTML). A placeholder without a
 * value is kept as written, so the writer sees what is left to fill.
 */
export function fillKnownFields(text: string, fields: Record<string, string>, opts: { html?: boolean } = {}): string {
  const byKey = new Map(Object.entries(fields).map(([k, v]) => [fieldKey(k), String(v ?? "").trim()]));
  return String(text ?? "").replace(PLACEHOLDER, (all, name: string) => {
    const value = byKey.get(fieldKey(name));
    if (!value) return all;
    return opts.html ? escapeHtml(value) : value;
  });
}

/** What the composer knows about a recipient ("Jane Doe <jane@x.com>"): firstName, lastName, name, email. */
export function recipientFields(recipient: string | undefined): Record<string, string> {
  if (!recipient) return {};
  const m = recipient.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  const email = (m ? m[2] : recipient).trim();
  const name = (m ? m[1] : "").trim();
  const [first = "", ...rest] = name.split(/\s+/).filter(Boolean);
  return { email, name, fullName: name, firstName: first, lastName: rest.join(" ") };
}

/** The header row of a CSV (quoted fields allowed): its column names, trimmed. */
export function csvHeader(csv: string): string[] {
  const text = String(csv ?? "").replace(/^\uFEFF/, "");
  const cols: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
      continue;
    }
    if (c === '"' && field === "") quoted = true;
    else if (c === ",") {
      cols.push(field.trim());
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (cols.length || field.trim()) break;
    } else field += c;
  }
  cols.push(field.trim());
  return cols.filter(Boolean);
}

/** Lines after the header that hold something (a rough count of the rows; quoted line breaks aside). */
export function csvRowCount(csv: string): number {
  const lines = String(csv ?? "").split(/\r?\n/).filter((l) => l.trim());
  return Math.max(0, lines.length - 1);
}
