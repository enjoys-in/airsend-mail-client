import { canReceive, COLLECTED_BOOK } from "@/lib/contacts/cards";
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
          ...prev,
          id: ids[i],
          account: account.toLowerCase(),
          email: r.email.toLowerCase(),
          name: r.name || prev?.name,
          lastUsed: now,
          useCount: (prev?.useCount ?? 0) + 1,
          // Writing to someone again brings them back.
          ignored: false,
        };
      });
      await db.contacts.bulkPut(rows);
    });
  } catch (e) {
    // Suggestions are a convenience: never fail a send because of them.
    console.warn("recordContacts error:", e);
  }
}

/** Folders whose senders aren't the user's contacts. */
const SKIPPED_FOLDERS = new Set(["spam", "junk", "trash", "deleted", "deleted items", "bin", "drafts"]);
const SENT_FOLDERS = new Set(["sent", "sent items", "sent mail"]);
/** Mails of the local store one scan reads. */
const MAIL_SCAN = 2000;

type CollectedMail = {
  from_email?: string;
  receipients?: unknown;
  folder?: string;
  timestamp?: string;
  created_at?: string;
};

/**
 * Remember who wrote these mails of `account`, to suggest them in To, Cc and Bcc; in Sent, whom the user wrote to.
 * Reading the same mail again changes nothing. No-reply addresses, and mail in Spam and Trash, are left out.
 */
export async function collectFromMails(account: string, mails: CollectedMail[]): Promise<void> {
  const mine = account.toLowerCase();
  if (!mine) return;
  const seen = new Map<string, { name?: string; at: number }>();
  for (const mail of mails) {
    const folder = (mail.folder ?? "").toLowerCase();
    if (SKIPPED_FOLDERS.has(folder)) continue;
    const people = SENT_FOLDERS.has(folder)
      ? (Array.isArray(mail.receipients) ? mail.receipients : []).filter((r): r is string => typeof r === "string")
      : [mail.from_email ?? ""];
    const at = new Date(mail.timestamp || mail.created_at || 0).getTime() || 0;
    for (const raw of people) {
      const person = parseRecipient(raw);
      const email = person?.email.toLowerCase();
      if (!person || !email || email === mine || !canReceive(email)) continue;
      const known = seen.get(email);
      if (!known || at >= known.at) seen.set(email, { name: person.name || known?.name, at });
      else if (!known.name) known.name = person.name;
    }
  }
  if (seen.size === 0) return;
  try {
    await db.transaction("rw", db.contacts, async () => {
      const found = [...seen];
      const existing = await db.contacts.bulkGet(found.map(([email]) => keyOf(account, email)));
      const rows = found.flatMap(([email, { name, at }], i): ContactRecord[] => {
        const prev = existing[i];
        if (prev && (prev.lastReceived ?? 0) >= at && (prev.name || !name)) return [];
        return [
          {
            lastUsed: 0,
            useCount: 0,
            ...prev,
            id: keyOf(account, email),
            account: mine,
            email,
            // The name the user wrote to them by stays.
            name: prev?.name || name,
            lastReceived: Math.max(prev?.lastReceived ?? 0, at),
          },
        ];
      });
      if (rows.length > 0) await db.contacts.bulkPut(rows);
    });
  } catch (e) {
    // As above: a convenience, which never gets in the way of mail.
    console.warn("collectFromMails error:", e);
  }
}

/** The same for the mail this device keeps of `account`. */
export async function collectFromStoredMails(account: string): Promise<void> {
  if (!account) return;
  const mails = await db.mails.where("receipient").equalsIgnoreCase(account).limit(MAIL_SCAN).toArray().catch(() => []);
  await collectFromMails(account, mails as CollectedMail[]);
}

/** People to keep in the server's address book, whoever wrote last first. */
export async function contactsToSave(account: string, wanted: (email: string) => boolean, limit: number) {
  const rows = await db.contacts.where("account").equals(account.toLowerCase()).toArray();
  return rows
    .filter((c) => !c.saved && !c.ignored && wanted(c.email))
    .sort((a, b) => lastSeen(b) - lastSeen(a))
    .slice(0, limit);
}

export async function markSaved(account: string, emails: string[]): Promise<void> {
  if (emails.length === 0) return;
  const ids = emails.map((email) => keyOf(account, email));
  await db.contacts.where("id").anyOf(ids).modify({ saved: true });
}

/** Someone the user deleted from their contacts: mail from them doesn't bring them back. */
export async function ignoreContacts(account: string, emails: string[]): Promise<void> {
  const mine = account.toLowerCase();
  const list = [...new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean))];
  if (list.length === 0) return;
  await db.transaction("rw", db.contacts, async () => {
    const existing = await db.contacts.bulkGet(list.map((email) => keyOf(account, email)));
    await db.contacts.bulkPut(
      list.map((email, i) => ({
        lastUsed: 0,
        useCount: 0,
        ...existing[i],
        id: keyOf(account, email),
        account: mine,
        email,
        saved: true,
        ignored: true,
      })),
    );
  });
}

/** Someone the user saved as a contact again: suggested again. */
export async function unignoreContacts(account: string, emails: string[]): Promise<void> {
  const ids = [...new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean))].map((email) =>
    keyOf(account, email),
  );
  if (ids.length === 0) return;
  await db.contacts.where("id").anyOf(ids).modify({ ignored: false });
}

const lastSeen = (c: Pick<ContactRecord, "lastUsed" | "lastReceived">) => Math.max(c.lastUsed, c.lastReceived ?? 0);

/** Someone to suggest: from the address books, or from mail. */
export type SuggestedContact = Pick<ContactRecord, "email" | "name" | "lastUsed" | "lastReceived">;

/** Everyone of an account to suggest, each address once: a contact's own name goes before the one its mail had. */
async function everyone(account: string): Promise<SuggestedContact[]> {
  const mine = account.toLowerCase();
  const [rows, cards] = await Promise.all([
    db.contacts.where("account").equals(mine).toArray(),
    db.address_cards.where("account").equals(mine).toArray(),
  ]);
  const people = new Map<string, SuggestedContact>();
  // Removed from the suggestions (or deleted): an address book card doesn't bring them back either.
  const ignored = new Set(rows.filter((row) => row.ignored).map((row) => row.email));
  for (const row of rows) if (!row.ignored) people.set(row.email, row);
  for (const card of cards) {
    for (const { value } of card.emails) {
      const email = value.toLowerCase();
      if (ignored.has(email)) continue;
      const known = people.get(email);
      const name = card.name && card.name.toLowerCase() !== email ? card.name : known?.name;
      people.set(email, { lastUsed: 0, ...known, email, name });
    }
  }
  return [...people.values()];
}

/**
 * Those of `emails` the user doesn't know: not saved in an address book, and never written to. Someone who only wrote
 * to the user counts as unknown, although they are suggested: a stranger's first mail doesn't make them a contact.
 * `accounts`: the sending address and the signed-in account. When the store can't be read, nobody is unknown.
 */
export async function notInContacts(accounts: string[], emails: string[]): Promise<string[]> {
  const mine = [...new Set(accounts.filter(Boolean).map((account) => account.toLowerCase()))];
  const wanted = [...new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean))];
  if (mine.length === 0 || wanted.length === 0) return [];
  try {
    const known = new Set<string>();
    const written = await db.contacts.bulkGet(mine.flatMap((account) => wanted.map((email) => keyOf(account, email))));
    for (const contact of written) if (contact && contact.useCount > 0) known.add(contact.email);

    const [books, cards] = await Promise.all([
      db.address_books.where("account").anyOf(mine).toArray(),
      db.address_cards.where("account").anyOf(mine).toArray(),
    ]);
    const collected = new Set(books.filter((book) => book.name === COLLECTED_BOOK).map((book) => `${book.account}|${book.id}`));
    for (const card of cards) {
      if (collected.has(`${card.account}|${card.bookId}`)) continue;
      for (const { value } of card.emails) known.add(value.toLowerCase());
    }

    // Written to from another device, or by an inline reply: only the Sent copy tells
    if (wanted.some((email) => !known.has(email))) {
      const sent = await db.mails
        .where("receipient")
        .anyOfIgnoreCase(mine)
        .filter((mail) => SENT_FOLDERS.has((mail.folder ?? "").toLowerCase()))
        .limit(MAIL_SCAN)
        .toArray();
      for (const mail of sent) {
        for (const raw of Array.isArray(mail.receipients) ? mail.receipients : []) {
          const person = typeof raw === "string" ? parseRecipient(raw) : null;
          if (person) known.add(person.email.toLowerCase());
        }
      }
    }
    return wanted.filter((email) => !known.has(email));
  } catch (e) {
    console.warn("notInContacts error:", e);
    return [];
  }
}

/**
 * Contacts of an account for the suggestion list. With no query: whom the user wrote to last, then who wrote to them
 * last, then the rest of the address books. With a query: address/name matches, prefix matches ahead of the rest, in
 * that same order.
 */
export async function searchContacts(
  account: string,
  query = "",
  limit = 8
): Promise<SuggestedContact[]> {
  if (!account) return [];
  const all = await everyone(account);

  const q = query.trim().toLowerCase();
  const byRecent = (a: SuggestedContact, b: SuggestedContact) =>
    b.lastUsed - a.lastUsed ||
    (b.lastReceived ?? 0) - (a.lastReceived ?? 0) ||
    (a.name || a.email).localeCompare(b.name || b.email);
  if (!q) return all.sort(byRecent).slice(0, limit);

  const score = (c: SuggestedContact) => {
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
