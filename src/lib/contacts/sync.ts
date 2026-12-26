/**
 * Keeps this device's copy of the account's address books in step with the server, and keeps there the people collected
 * from mail. A sync reads only what changed since the last one. Of several tabs one syncs, for all: the copy is in
 * IndexedDB, which the composer's suggestions and Settings read.
 */
import { db, type AddressBookRow, type AddressCardRow } from "@/db";
import { collectFromStoredMails, contactsToSave, markSaved } from "@/db/contacts";
import * as api from "./api";
import { looksPersonal, type AddressBook, type ContactCard, type ContactsConfig } from "./cards";

/** The address book for people collected from mail, apart from the user's own. */
export const COLLECTED_BOOK = "Collected contacts";
/** As many people as one sync adds to it. */
const COLLECTED_AT_ONCE = 100;
/** After a failure the next try waits at least this long, so an account the server doesn't know isn't asked every few minutes. */
const RETRY_AFTER_MS = 30 * 60 * 1000;

export interface ContactsSyncState {
  /** The server's state the local copy shows; "" when it was never read. */
  state: string;
  synced_at: number;
  tried_at: number;
  error: string | null;
}

const NEVER: ContactsSyncState = { state: "", synced_at: 0, tried_at: 0, error: null };

export const syncKey = (account: string) => `contacts_sync::${account.toLowerCase()}`;

export function parseSyncState(value: string | undefined): ContactsSyncState {
  if (!value) return NEVER;
  try {
    return { ...NEVER, ...(JSON.parse(value) as Partial<ContactsSyncState>) };
  } catch {
    return NEVER;
  }
}

const read = async (account: string) => parseSyncState((await db.sync_meta.get(syncKey(account)))?.value);

const write = (account: string, state: ContactsSyncState) =>
  db.sync_meta.put({ key: syncKey(account), value: JSON.stringify(state) });

/** Whether a sync is due: the interval passed, or a while since one failed. */
export function isDue(state: ContactsSyncState, intervalMinutes: number, now: number): boolean {
  const interval = intervalMinutes * 60 * 1000;
  if (state.error) return now - state.tried_at >= Math.max(interval, RETRY_AFTER_MS);
  return now - state.synced_at >= interval;
}

const rowsOf = <T extends { id: string }>(account: string, items: T[]) =>
  items.map((item) => ({ ...item, account, key: `${account}|${item.id}` }));

/** Reads what changed on the server into this device's copy; the state the copy then shows. */
async function pull(account: string, since: string): Promise<string> {
  const books: AddressBook[] = await api.fetchBooks();
  const changes = since ? await api.fetchChanges(since) : null;
  let state: string;
  let cards: ContactCard[];
  if (changes) {
    state = changes.state;
    cards = await api.fetchCards(changes.changed);
  } else {
    ({ state, cards } = await api.fetchAllCards());
  }
  await db.transaction("rw", db.address_books, db.address_cards, async () => {
    await db.address_books.where("account").equals(account).delete();
    await db.address_books.bulkPut(rowsOf(account, books) as AddressBookRow[]);
    if (changes) await db.address_cards.bulkDelete(changes.destroyed.map((id) => `${account}|${id}`));
    else await db.address_cards.where("account").equals(account).delete();
    await db.address_cards.bulkPut(rowsOf(account, cards) as AddressCardRow[]);
  });
  return state;
}

/** Keeps people collected from mail on the server; whether any were added. */
async function push(account: string): Promise<boolean> {
  const known = new Set<string>();
  await db.address_cards
    .where("account")
    .equals(account)
    .each((card) => card.emails.forEach((email) => known.add(email.value.toLowerCase())));
  const found = await contactsToSave(account, looksPersonal, COLLECTED_AT_ONCE);
  const there = found.filter((person) => known.has(person.email));
  await markSaved(account, there.map((person) => person.email));
  const people = found.filter((person) => !known.has(person.email));
  if (people.length === 0) return false;
  const books = await db.address_books.where("account").equals(account).toArray();
  const book =
    books.find((b) => b.name === COLLECTED_BOOK)?.id ??
    (await api.createBook(COLLECTED_BOOK, "People from your mail, added by AirSend"));
  const saved = await api.saveCollected(people, book);
  await markSaved(account, saved);
  return saved.length > 0;
}

/**
 * Sync the contacts of `email` now, or with `force` off only when it is due. Another tab's sync is left to finish.
 * Its failure is kept with the state, for Settings to show, and thrown.
 */
export async function syncContacts(email: string, config: ContactsConfig, force = false): Promise<void> {
  const account = email.toLowerCase();
  if (!account || (!config.enabled && !force)) return;
  const run = async () => {
    const before = await read(account);
    if (!force && !isDue(before, config.sync_interval, Date.now())) return;
    try {
      let state = await pull(account, before.state);
      if (config.collect && (await push(account))) state = await pull(account, state);
      const now = Date.now();
      await write(account, { state, synced_at: now, tried_at: now, error: null });
    } catch (error) {
      const message = error instanceof api.ContactsError ? error.message : "Your contacts couldn't be reached.";
      await write(account, { ...before, tried_at: Date.now(), error: message });
      throw error;
    }
  };
  if (config.collect) await collectFromStoredMails(account);
  if (typeof navigator === "undefined" || !navigator.locks) return run();
  // A background sync leaves it to the tab that is at it; one the user asked for waits its turn.
  await navigator.locks.request(`airsend:contacts:${account}`, { ifAvailable: !force }, (lock) => (lock ? run() : undefined));
}
