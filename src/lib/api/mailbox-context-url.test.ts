// Run: npx tsx src/lib/api/mailbox-context-url.test.ts
// A tab opened by a folder's "Open in new window": ?mailbox= picks its mailbox, then leaves the address.
import assert from "node:assert/strict";

const session = new Map<string, string>([["airsend:active-mailbox", "other@x.com"]]);
let href = "https://app.test/v2/u/mail/inbox?mailbox=Team%40X.com&q=1";
const replaced: string[] = [];
Object.assign(globalThis, {
  window: globalThis,
  location: { get href() { return href; } },
  history: {
    state: null,
    replaceState: (_s: unknown, _t: string, url: string) => {
      replaced.push(url);
      href = `https://app.test${url}`;
    },
  },
  sessionStorage: {
    getItem: (k: string) => session.get(k) ?? null,
    setItem: (k: string, v: string) => void session.set(k, v),
    removeItem: (k: string) => void session.delete(k),
  },
  document: { cookie: "" },
});

async function main() {
  const { getActiveMailbox } = await import("./mailbox-context");
  assert.equal(getActiveMailbox(), "team@x.com", "the URL's mailbox wins over what sessionStorage held");
  assert.equal(session.get("airsend:active-mailbox"), "team@x.com", "kept for a reload of this tab");
  assert.deepEqual(replaced, ["/v2/u/mail/inbox?q=1"], "?mailbox= is taken off the address, other params stay");
  console.log("mailbox-context-url.test: ok");
}

void main();
