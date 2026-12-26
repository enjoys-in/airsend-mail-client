/** The calendar server's address books over JMAP (RFC 9610; cal-dev docs/API_REFERENCE.md, "Contacts"). */
import { caldevInstance } from "@/lib/api/api.instance";
import { getMid } from "@/lib/api/auth-state";
import { cardPatch, newCard, parseBook, parseCard, type AddressBook, type ContactCard, type ContactFields } from "./cards";

const CONTACTS = "urn:ietf:params:jmap:contacts";
const USING = ["urn:ietf:params:jmap:core", CONTACTS];
/** The most cards one call reads. */
export const CARDS_AT_ONCE = 500;

export class ContactsError extends Error {
  constructor(message: string, readonly type = "") {
    super(message);
    this.name = "ContactsError";
  }
}

type Body = Record<string, any>;

/**
 * Contacts sync on their own in the background, so a refused sign-in is an answer to handle here: as an axios error it
 * would send the user to the sign-in page (lib/api/api.instance.ts) from whatever they are doing.
 */
const answered = { validateStatus: () => true };

function refuse(status: number, data: Body | undefined): never {
  if (status === 401) throw new ContactsError("Sign in again to sync your contacts.", "signIn");
  throw new ContactsError(data?.message || data?.error || `The contacts server answered ${status}.`, "unavailable");
}

let session: { mid: string | null; accountId: string } | null = null;

async function accountId(): Promise<string> {
  const mid = getMid();
  if (session && session.mid === mid) return session.accountId;
  const { status, data } = await caldevInstance.get<Body>("/jmap/session", answered);
  if (status < 200 || status >= 300) refuse(status, data);
  const id: string | undefined = data?.primaryAccounts?.[CONTACTS];
  if (!id) throw new ContactsError("This server has no contacts.", "unavailable");
  session = { mid, accountId: id };
  return id;
}

async function call(method: string, args: Body): Promise<Body> {
  const { status, data } = await caldevInstance.post<Body>(
    "/jmap/api",
    { using: USING, methodCalls: [[method, { accountId: await accountId(), ...args }, "c0"]] },
    answered,
  );
  if (status < 200 || status >= 300) refuse(status, data);
  const [name, body] = (data?.methodResponses?.[0] ?? []) as [string?, Body?];
  if (!name || !body) throw new ContactsError("The contacts server gave no answer.", "unavailable");
  if (name === "error") throw new ContactsError(body.description || body.type || "The contacts server refused.", body.type);
  return body;
}

/** Why one object of a `/set` was refused. */
function refused(error: Body | undefined): ContactsError {
  return new ContactsError(error?.description || error?.type || "The contacts server refused the change.", error?.type);
}

const cards = (body: Body): ContactCard[] =>
  ((body.list ?? []) as unknown[]).map(parseCard).filter((card): card is ContactCard => card !== null);

export async function fetchBooks(): Promise<AddressBook[]> {
  const body = await call("AddressBook/get", { ids: null });
  return ((body.list ?? []) as unknown[]).map(parseBook).filter((book): book is AddressBook => book !== null);
}

export async function createBook(name: string, description = ""): Promise<string> {
  const body = await call("AddressBook/set", { create: { b1: { name, ...(description ? { description } : {}) } } });
  const id = body.created?.b1?.id;
  if (!id) throw refused(body.notCreated?.b1);
  return id;
}

export async function renameBook(id: string, name: string): Promise<void> {
  const body = await call("AddressBook/set", { update: { [id]: { name } } });
  if (body.notUpdated?.[id]) throw refused(body.notUpdated[id]);
}

/** Deletes the address book with the contacts in it. */
export async function deleteBook(id: string): Promise<void> {
  const body = await call("AddressBook/set", { destroy: [id], onDestroyRemoveContents: true });
  if (body.notDestroyed?.[id]) throw refused(body.notDestroyed[id]);
}

export async function fetchCards(ids: string[]): Promise<ContactCard[]> {
  const found: ContactCard[] = [];
  for (let at = 0; at < ids.length; at += CARDS_AT_ONCE) {
    found.push(...cards(await call("ContactCard/get", { ids: ids.slice(at, at + CARDS_AT_ONCE) })));
  }
  return found;
}

/** Every card, and the state they were read from: read first, so what changes meanwhile comes with the next changes. */
export async function fetchAllCards(): Promise<{ state: string; cards: ContactCard[] }> {
  const { state } = await call("ContactCard/get", { ids: [] });
  const ids = new Set<string>();
  for (let position = 0; ; position += CARDS_AT_ONCE) {
    const page: string[] = (await call("ContactCard/query", { position, limit: CARDS_AT_ONCE })).ids ?? [];
    page.forEach((id) => ids.add(id));
    if (page.length < CARDS_AT_ONCE) break;
  }
  return { state: String(state ?? ""), cards: await fetchCards([...ids]) };
}

export interface CardChanges {
  state: string;
  changed: string[];
  destroyed: string[];
}

/** What changed since `state`; null when the server can't tell, and everything has to be read again. */
export async function fetchChanges(state: string): Promise<CardChanges | null> {
  const changed = new Set<string>();
  const destroyed = new Set<string>();
  let since = state;
  for (;;) {
    let body: Body;
    try {
      body = await call("ContactCard/changes", { sinceState: since, maxChanges: CARDS_AT_ONCE });
    } catch (error) {
      if (error instanceof ContactsError && error.type === "cannotCalculateChanges") return null;
      throw error;
    }
    for (const id of [...(body.created ?? []), ...(body.updated ?? [])] as string[]) {
      changed.add(id);
      destroyed.delete(id);
    }
    for (const id of (body.destroyed ?? []) as string[]) {
      destroyed.add(id);
      changed.delete(id);
    }
    const next = String(body.newState ?? since);
    if (!body.hasMoreChanges || next === since) return { state: next, changed: [...changed], destroyed: [...destroyed] };
    since = next;
  }
}

export async function createCard(fields: ContactFields, bookId?: string): Promise<string> {
  const body = await call("ContactCard/set", { create: { c1: newCard(fields, bookId) } });
  const id = body.created?.c1?.id;
  if (!id) throw refused(body.notCreated?.c1);
  return id;
}

/**
 * Keeps people collected from mail in the address book `bookId`, and says which are there now. Each has a uid of its
 * address, so two devices that collect the same person keep one card.
 */
export async function saveCollected(people: { email: string; name?: string }[], bookId: string): Promise<string[]> {
  if (people.length === 0) return [];
  const create = Object.fromEntries(
    people.map((person, i) => [
      `p${i}`,
      newCard(
        { name: person.name || person.email, emails: [{ value: person.email }], phones: [], organization: "", title: "", note: "" },
        bookId,
        `urn:airsend:collected:${person.email.toLowerCase()}`,
      ),
    ]),
  );
  const body = await call("ContactCard/set", { create });
  return people
    .filter((_, i) => body.created?.[`p${i}`] || body.notCreated?.[`p${i}`]?.type === "alreadyExists")
    .map((person) => person.email);
}

export async function updateCard(card: ContactCard, fields: ContactFields & { bookId?: string }): Promise<void> {
  const patch = cardPatch(card, fields);
  if (Object.keys(patch).length === 0) return;
  const body = await call("ContactCard/set", { update: { [card.id]: patch } });
  if (body.notUpdated?.[card.id]) throw refused(body.notUpdated[card.id]);
}

export async function deleteCards(ids: string[]): Promise<void> {
  const body = await call("ContactCard/set", { destroy: ids });
  const failed = ids.find((id) => body.notDestroyed?.[id] && body.notDestroyed[id].type !== "notFound");
  if (failed) throw refused(body.notDestroyed[failed]);
}
