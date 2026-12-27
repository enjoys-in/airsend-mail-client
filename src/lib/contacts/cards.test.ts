import assert from "node:assert/strict";
import { canReceive, cardPatch, contactsConfig, looksPersonal, newCard, parseCard, type ContactCard } from "./cards";

const raw = {
  "@type": "Card",
  version: "1.0",
  id: "c-1",
  uid: "urn:uuid:1",
  addressBookIds: { "book-1": true },
  name: { components: [{ kind: "given", value: "Asha" }, { kind: "separator", value: " " }, { kind: "surname", value: "Rao" }] },
  emails: { e1: { address: "asha@example.com", contexts: { work: true } }, "e/2": { address: "asha@home.example" } },
  phones: { p1: { number: "+91 90000 00000", features: { mobile: true } } },
  organizations: { o7: { name: "Enjoys" } },
};

// what the app shows of a card: a name from its parts when it has no full one
const card = parseCard(raw) as ContactCard;
assert.equal(card.name, "Asha Rao");
assert.equal(card.bookId, "book-1");
assert.deepEqual(card.emails, [{ key: "e1", value: "asha@example.com" }, { key: "e/2", value: "asha@home.example" }]);
assert.deepEqual(card.keys, { organization: "o7", title: undefined, note: undefined });
// anything else is no card, and a bare one shows empty rather than failing
assert.equal(parseCard({ name: {} }), null);
assert.equal(parseCard(null), null);
assert.deepEqual(parseCard({ id: "x", emails: null, phones: [1] })?.emails, []);

// nothing changed: nothing is sent
assert.deepEqual(cardPatch(card, card), {});
// an edit names only what changed, so labels stay; a removed entry goes, and a key with a slash is escaped
assert.deepEqual(
  cardPatch(card, {
    ...card,
    emails: [{ key: "e1", value: "asha@new.example" }, { value: " second@example.com " }, { value: "" }],
    organization: "",
    title: "Engineer",
    bookId: "book-2",
  }),
  {
    "emails/e1/address": "asha@new.example",
    "emails/e~12": null,
    "emails/e2": { address: "second@example.com" },
    "organizations/o7": null,
    titles: { t1: { name: "Engineer" } },
    addressBookIds: { "book-2": true },
  },
);
// a card without a list gets the whole list: a path can't go through what isn't there
const bare = parseCard({ id: "c-2", name: { full: "Bo" } }) as ContactCard;
assert.deepEqual(cardPatch(bare, { ...bare, phones: [{ value: "123" }], note: "met in Goa" }), {
  phones: { p1: { number: "123" } },
  notes: { n1: { note: "met in Goa" } },
});

// a new card holds what was filled in, and its name's parts
const made = newCard({ name: "Asha Devi Rao", emails: [{ value: "a@x.com" }, { value: " " }], phones: [], organization: "", title: "", note: "" }, "book-1");
assert.deepEqual(made.name, { full: "Asha Devi Rao", components: [{ kind: "given", value: "Asha Devi" }, { kind: "surname", value: "Rao" }] });
assert.deepEqual(made.emails, { e1: { address: "a@x.com" } });
assert.ok(!("phones" in made) && !("organizations" in made));

// no one reads these
for (const email of ["no-reply@x.com", "noreply@x.com", "do-not-reply@x.com", "noreply+123@x.com", "MAILER-DAEMON@x.com", "bounce-77@x.com", "orders-noreply@x.com"]) {
  assert.ok(!canReceive(email), email);
}
// these can be written to, but aren't kept in the address book without being asked
for (const email of ["support@x.com", "newsletter@x.com", "notifications@github.example", "billing+4@x.com", "a1b2c3d4e5f60718293a@x.com"]) {
  assert.ok(canReceive(email) && !looksPersonal(email), email);
}
// people, whose names only begin like those
for (const email of ["asha@example.com", "asha.rao+work@example.com", "newsome@x.com", "teamster.joe@x.com", "norelle@x.com", "bounceback.bill@x.com"]) {
  assert.ok(looksPersonal(email), email);
}

// contacts sync every 5 minutes until the user chooses, and never more often
assert.deepEqual(contactsConfig(undefined), { enabled: true, sync_interval: 5, collect: true });
assert.deepEqual(contactsConfig({ enabled: false, sync_interval: 60 }), { enabled: false, sync_interval: 60, collect: true });
assert.equal(contactsConfig({ sync_interval: 0 }).sync_interval, 5);
assert.equal(contactsConfig({ sync_interval: 1 }).sync_interval, 1);

console.log("contacts/cards ok");
