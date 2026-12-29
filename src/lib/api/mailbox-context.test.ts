// Run: node_modules/.bin/jiti src/lib/api/mailbox-context.test.ts
import assert from "node:assert/strict";

// A browser tab: its own sessionStorage, and the cookie jar every tab shares
const session = new Map<string, string>();
let cookieJar = "";
Object.assign(globalThis, {
  window: globalThis,
  sessionStorage: {
    getItem: (k: string) => session.get(k) ?? null,
    setItem: (k: string, v: string) => void session.set(k, v),
    removeItem: (k: string) => void session.delete(k),
  },
  document: {
    get cookie() { return cookieJar; },
    set cookie(v: string) {
      const [pair] = v.split(";");
      const [name] = pair.split("=");
      const rest = cookieJar.split("; ").filter((c) => c && !c.startsWith(`${name}=`));
      const expires = /expires=([^;]+)/i.exec(v)?.[1];
      if (!expires || new Date(expires).getTime() > Date.now()) rest.push(pair); // a past date deletes it
      cookieJar = rest.join("; ");
    },
  },
});

async function main() {
  // Another tab left the old cross-tab cookie on a shared mailbox
  cookieJar = "airsend_active_mailbox=no-reply%40airsend.in";
  const { getActiveMailbox, setActiveMailbox } = await import("./mailbox-context");

  assert.equal(getActiveMailbox(), null, "this tab opened nothing: its own mailbox, not another tab's");
  assert.equal(cookieJar.includes("airsend_active_mailbox"), false, "the old cookie is removed");

  setActiveMailbox("No-Reply@AirSend.in");
  assert.equal(getActiveMailbox(), "no-reply@airsend.in");
  assert.equal(session.get("airsend:active-mailbox"), "no-reply@airsend.in", "kept for a reload of this tab");
  assert.equal(cookieJar.includes("airsend_active_mailbox"), false, "no cookie: other tabs don't see it");

  setActiveMailbox(null);
  cookieJar = "airsend_active_mailbox=no-reply%40airsend.in"; // an old tab writes the cookie again
  assert.equal(getActiveMailbox(), null, "back on the own mailbox, whatever the cookie says");
  assert.equal(session.has("airsend:active-mailbox"), false);

  console.log("mailbox-context.test: ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
