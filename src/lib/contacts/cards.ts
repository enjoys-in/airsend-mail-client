/**
 * Contacts as the calendar server keeps them: JSContact cards (RFC 9553) over JMAP, the same address books that phones
 * and mail apps sync over CardDAV. This file turns a card into what the app shows and an edit back into a patch that
 * leaves everything else on the card (labels, photos, birthdays) as it was. No network and no storage in here.
 */

export interface ContactValue {
  /** The entry's key on the card; none for one the user just added. */
  key?: string;
  value: string;
}

export interface ContactFields {
  name: string;
  emails: ContactValue[];
  phones: ContactValue[];
  organization: string;
  title: string;
  note: string;
}

export interface ContactCard extends ContactFields {
  id: string;
  bookId: string;
  /** Where the single-line fields live on the card, so an edit changes that entry and no other. */
  keys: { organization?: string; title?: string; note?: string };
}

/** The address book AirSend keeps people from the user's mail in; not saved by the user themselves. */
export const COLLECTED_BOOK = "Collected contacts";

export interface AddressBook {
  id: string;
  name: string;
  description: string;
  isDefault: boolean;
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** The entries of a card's map property, in the card's order. */
function entries(value: unknown): [string, Json][] {
  if (!isObject(value)) return [];
  return Object.entries(value).filter((entry): entry is [string, Json] => isObject(entry[1]));
}

function nameOf(value: unknown): string {
  if (!isObject(value)) return "";
  const full = text(value.full);
  if (full) return full;
  const parts = Array.isArray(value.components) ? value.components : [];
  return parts
    .filter((part): part is Json => isObject(part) && part.kind !== "separator")
    .map((part) => text(part.value))
    .filter(Boolean)
    .join(" ");
}

/** What the app shows of a card; null for one without an id. */
export function parseCard(raw: unknown): ContactCard | null {
  if (!isObject(raw) || !text(raw.id)) return null;
  const values = (property: unknown, field: string): ContactValue[] =>
    entries(property)
      .map(([key, entry]) => ({ key, value: text(entry[field]) }))
      .filter((entry) => entry.value);
  const first = (property: unknown, field: string) => values(property, field)[0];
  const organization = first(raw.organizations, "name");
  const title = first(raw.titles, "name");
  const note = first(raw.notes, "note");
  const books = isObject(raw.addressBookIds) ? Object.keys(raw.addressBookIds) : [];
  return {
    id: text(raw.id),
    bookId: books[0] ?? "",
    name: nameOf(raw.name),
    emails: values(raw.emails, "address"),
    phones: values(raw.phones, "number"),
    organization: organization?.value ?? "",
    title: title?.value ?? "",
    note: note?.value ?? "",
    keys: { organization: organization?.key, title: title?.key, note: note?.key },
  };
}

export function parseBook(raw: unknown): AddressBook | null {
  if (!isObject(raw) || !text(raw.id)) return null;
  return { id: text(raw.id), name: text(raw.name), description: text(raw.description), isDefault: raw.isDefault === true };
}

/** A name with its parts, which phones sort and show by: the last word is the surname. */
function nameValue(full: string): Json {
  const words = full.trim().split(/\s+/);
  const surname = words.length > 1 ? words.pop() : undefined;
  return {
    full: full.trim(),
    components: [
      { kind: "given", value: words.join(" ") },
      ...(surname ? [{ kind: "surname", value: surname }] : []),
    ],
  };
}

const filled = (values: ContactValue[]) =>
  values.map((entry) => ({ ...entry, value: entry.value.trim() })).filter((entry) => entry.value);

/** A new card in the address book `bookId`, or in the default one. */
export function newCard(fields: ContactFields, bookId?: string, uid?: string): Json {
  const map = (values: ContactValue[], prefix: string, field: string) =>
    Object.fromEntries(filled(values).map((entry, i) => [`${prefix}${i + 1}`, { [field]: entry.value }]));
  const emails = map(fields.emails, "e", "address");
  const phones = map(fields.phones, "p", "number");
  const organization = fields.organization.trim();
  const title = fields.title.trim();
  const note = fields.note.trim();
  return {
    "@type": "Card",
    version: "1.0",
    ...(uid ? { uid } : {}),
    ...(bookId ? { addressBookIds: { [bookId]: true } } : {}),
    ...(fields.name.trim() ? { name: nameValue(fields.name) } : {}),
    ...(Object.keys(emails).length ? { emails } : {}),
    ...(Object.keys(phones).length ? { phones } : {}),
    ...(organization ? { organizations: { o1: { name: organization } } } : {}),
    ...(title ? { titles: { t1: { name: title } } } : {}),
    ...(note ? { notes: { n1: { note } } } : {}),
  };
}

/** A key as one part of a patch's path (RFC 6901). */
const pathPart = (key: string) => key.replace(/~/g, "~0").replace(/\//g, "~1");

/** What changes `before` into `after`, as a JMAP patch: only what the user changed. */
export function cardPatch(before: ContactCard, after: ContactFields & { bookId?: string }): Json {
  const patch: Json = {};
  const list = (property: string, field: string, prefix: string, was: ContactValue[], now: ContactValue[]) => {
    const kept = filled(now);
    if (was.length === 0) {
      // The card may not have the map at all, and a path can't go through what isn't there.
      if (kept.length > 0) patch[property] = Object.fromEntries(kept.map((e, i) => [`${prefix}${i + 1}`, { [field]: e.value }]));
      return;
    }
    const byKey = new Map(kept.filter((e) => e.key).map((e) => [e.key, e.value]));
    for (const entry of was) {
      const key = entry.key ?? "";
      const value = byKey.get(key);
      if (value === undefined) patch[`${property}/${pathPart(key)}`] = null;
      else if (value !== entry.value) patch[`${property}/${pathPart(key)}/${field}`] = value;
    }
    const taken = new Set(was.map((e) => e.key));
    let next = 1;
    for (const entry of kept.filter((e) => !e.key)) {
      while (taken.has(`${prefix}${next}`)) next++;
      taken.add(`${prefix}${next}`);
      patch[`${property}/${prefix}${next}`] = { [field]: entry.value };
    }
  };
  const single = (property: string, field: string, prefix: string, key: string | undefined, was: string, now: string) => {
    const value = now.trim();
    if (value === was) return;
    if (!key) patch[property] = { [`${prefix}1`]: { [field]: value } };
    else if (value) patch[`${property}/${pathPart(key)}/${field}`] = value;
    else patch[`${property}/${pathPart(key)}`] = null;
  };
  if (after.name.trim() !== before.name) patch.name = after.name.trim() ? nameValue(after.name) : null;
  list("emails", "address", "e", before.emails, after.emails);
  list("phones", "number", "p", before.phones, after.phones);
  single("organizations", "name", "o", before.keys.organization, before.organization, after.organization);
  single("titles", "name", "t", before.keys.title, before.title, after.title);
  single("notes", "note", "n", before.keys.note, before.note, after.note);
  if (after.bookId && after.bookId !== before.bookId) patch.addressBookIds = { [after.bookId]: true };
  return patch;
}

/** The part before the @ of addresses no person reads. */
const UNREAD = /^(?:no-?_?\.?reply|do-?_?\.?not-?_?\.?reply|mailer-daemon|postmaster|bounces?|return|unsubscribe)(?:[+._-].*|\d*)$/i;
/** And of those that write to many: suggested, but not worth keeping in the address book. */
const BULK =
  /^(?:notifications?|notify|alerts?|newsletters?|news|updates?|marketing|promo(?:tion)?s?|offers?|deals|digest|billing|invoices?|receipts?|orders?|auto(?:mated|-?confirm)?|system|robot|bot|info|hello|team|support|help|service|account|accounts|security|mailer|mail)(?:[+._-].*|\d*)$/i;

/** Whether someone may write to `email`: false for no-reply and bounce addresses. */
export function canReceive(email: string): boolean {
  const local = email.split("@")[0] ?? "";
  return local !== "" && !UNREAD.test(local) && !/(?:^|[+._-])no-?_?reply(?:[+._-]|$)/i.test(local);
}

/** Whether `email` looks like a person's, for keeping it in the address book without being asked. */
export function looksPersonal(email: string): boolean {
  const local = email.split("@")[0] ?? "";
  // Long machine-made parts: tracking and reply tokens.
  return canReceive(email) && !BULK.test(local) && local.length <= 40 && !/[0-9a-f]{16,}/i.test(local);
}

export const CONTACT_SYNC_OPTIONS = [
  { value: "1", label: "Every minute" },
  { value: "5", label: "Every 5 minutes" },
  { value: "15", label: "Every 15 minutes" },
  { value: "30", label: "Every 30 minutes" },
  { value: "60", label: "Every hour" },
  { value: "360", label: "Every 6 hours" },
  { value: "1440", label: "Every 24 hours" },
] as const;

export interface ContactsConfig {
  /** Keep the address books on this device in step with the server. */
  enabled: boolean;
  /** Minutes between two syncs. */
  sync_interval: number;
  /** Suggest the people who write to the user, and keep them in their own address book. */
  collect: boolean;
}

/** The stored settings, whole and in range; accounts that never chose any sync every 5 minutes. */
export function contactsConfig(stored: Partial<ContactsConfig> | null | undefined): ContactsConfig {
  const minutes = Number(stored?.sync_interval);
  return {
    enabled: stored?.enabled ?? true,
    sync_interval: Number.isFinite(minutes) && minutes >= 1 ? minutes : 5,
    collect: stored?.collect ?? true,
  };
}
