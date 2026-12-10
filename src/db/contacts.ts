import { db, type ContactRecord } from ".";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAMED_RE = /^(.*?)\s*<([^\s@]+@[^\s@]+\.[^\s@]+)>$/;

/** Splits "Name <a@b.com>" or "a@b.com" into its name and address; null when it is no email. */
function parseRecipient(raw: string): { name?: string; email: string } | null {
  const value = raw.trim();
  const named = value.match(NAMED_RE);
  if (named) {
    const name = named[1].trim().replace(/^"|"$/g, "");
    return { name: name || undefined, email: named[2] };
  }
  return EMAIL_RE.test(value) ? { email: value } : null;
}

const keyOf = (account: string, email: string) =>
  `${account.toLowerCase()}|${email.toLowerCase()}`;

/** Formats a contact the way the composer stores chips: "Name <email>" or the bare address. */
export const contactToRecipient = (c: Pick<ContactRecord, "name" | "email">) =>
  c.name ? `${c.name} <${c.email}>` : c.email;

/**
 * Remember the addresses of a sent message. Existing contacts move to the top of
 * the "recent" list and their use count goes up.
 */
export async function recordContacts(account: string, recipients: string[]) {
  if (!account) return;
  const now = Date.now();
  const seen = new Map<string, { name?: string; email: string }>();
  for (const raw of recipients) {
    const parsed = parseRecipient(raw);
    if (parsed) seen.set(parsed.email.toLowerCase(), parsed);
  }
  if (seen.size === 0) return;

  try {
    await db.transaction("rw", db.contacts, async () => {
      const ids = [...seen.values()].map((r) => keyOf(account, r.email));
      const existing = await db.contacts.bulkGet(ids);
      const rows: ContactRecord[] = [...seen.values()].map((r, i) => {
        const prev = existing[i];
        return {
          id: ids[i],
          account: account.toLowerCase(),
          email: r.email.toLowerCase(),
          name: r.name || prev?.name,
          lastUsed: now,
          useCount: (prev?.useCount ?? 0) + 1,
        };
      });
      await db.contacts.bulkPut(rows);
    });
  } catch (e) {
    // Suggestions are a convenience: never fail a send because of them.
    console.warn("recordContacts error:", e);
  }
}

/**
 * Contacts of an account for the suggestion list. With no query: the most recently
 * used first. With a query: address/name matches, prefix matches ahead of the rest,
 * then by recency.
 */
export async function searchContacts(
  account: string,
  query = "",
  limit = 8
): Promise<ContactRecord[]> {
  if (!account) return [];
  const all = await db.contacts
    .where("account")
    .equals(account.toLowerCase())
    .toArray();

  const q = query.trim().toLowerCase();
  const byRecent = (a: ContactRecord, b: ContactRecord) => b.lastUsed - a.lastUsed;
  if (!q) return all.sort(byRecent).slice(0, limit);

  const score = (c: ContactRecord) => {
    const name = (c.name ?? "").toLowerCase();
    if (c.email.startsWith(q) || name.startsWith(q)) return 0;
    if (name.split(/\s+/).some((w) => w.startsWith(q))) return 1;
    if (c.email.includes(q) || name.includes(q)) return 2;
    return -1;
  };

  return all
    .map((c) => ({ c, s: score(c) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s || byRecent(a.c, b.c))
    .slice(0, limit)
    .map((x) => x.c);
}

export async function removeContact(account: string, email: string) {
  await db.contacts.delete(keyOf(account, email));
}
