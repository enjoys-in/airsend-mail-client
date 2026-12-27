// Run: bun src/lib/mail/sender-logo.test.ts
import assert from "node:assert/strict";
import { bimiLogoUrl, isRealFavicon, senderDomain, senderLogo } from "./sender-logo";

for (const [from, domain] of [
  ["Windscribe <hello@windscribe.com>", "windscribe.com"],
  ["<hello@windscribe.com>", "windscribe.com"],
  ["hello@windscribe.com>", "windscribe.com"],
  ["hello@Mail.Windscribe.com", "mail.windscribe.com"],
  [`"me@gmail.com via App" <no-reply@app.io>`, "app.io"],
  [`"Doe, John" <john@x.co.in> `, "x.co.in"],
  ["a@x.com, b@y.com", "y.com"],
  ["a@x.com.", "x.com"],
  ["Windscribe", null], ["a@localhost", null], ["", null], [undefined, null], ["a@x.com%3E", "x.com"],
] as const) assert.equal(senderDomain(from), domain, String(from));

assert.equal(isRealFavicon(16), false);
assert.equal(isRealFavicon(0), false);
assert.equal(isRealFavicon(32), true);

const txt = (...data: string[]) => ({ Answer: data.map((d) => ({ type: 16, data: d })) });
assert.equal(bimiLogoUrl(txt(`"v=BIMI1; l=https://x.com/logo.svg; a=https://x.com/vmc.pem"`)), "https://x.com/logo.svg");
assert.equal(bimiLogoUrl(txt(`"v=BIMI1; l=https://x.com/" "logo.svg;"`)), "https://x.com/logo.svg");
assert.equal(bimiLogoUrl(txt("alias.x.com.", "v=BIMI1; l=https://x.com/l.svg")), "https://x.com/l.svg");
for (const none of [null, {}, txt(), txt("v=BIMI1; l=; a=;"), txt("v=BIMI1; l=http://x.com/l.svg"), txt("v=BIMI1; l=javascript:alert(1)"), txt("v=spf1 l=https://x.com/l.svg")]) {
  assert.equal(bimiLogoUrl(none), null);
}
// ── which servers are asked (no network: Image and fetch are replaced) ──
const asked: string[] = [];
(globalThis as any).Image = class {
  onload?: () => void;
  naturalWidth = 0;
  set src(url: string) {
    asked.push(new URL(url).host);
    // Google: a real icon for has-icon.com, the 16x16 globe for others
    this.naturalWidth = url.includes("google.com") ? (url.includes("has-icon.com") ? 48 : 16) : 100;
    setTimeout(() => this.onload?.(), 0);
  }
};
(globalThis as any).fetch = async (url: string) => {
  asked.push(new URL(url).host);
  return { ok: true, json: async () => txt("v=BIMI1; l=https://sender.test/logo.svg") };
};
async function lookups() {
  const favicon = "https://www.google.com/s2/favicons?domain=has-icon.com&sz=64";
  assert.equal(await senderLogo("has-icon.com"), favicon);
  assert.equal(await senderLogo("has-icon.com", { bimi: false }), favicon);
  assert.deepEqual(asked.splice(0), ["www.google.com"], "asked once, no BIMI lookup when there is an icon");

  assert.equal(await senderLogo("no-icon.com", { bimi: false }), null);
  assert.deepEqual(asked.splice(0), ["www.google.com"], "spam: neither the DNS record nor the sender's server");
  assert.equal(await senderLogo("no-icon.com"), "https://sender.test/logo.svg", "the same sender outside spam");
  assert.deepEqual(asked.splice(0), ["dns.google", "sender.test"]);
  assert.equal(await senderLogo("no-icon.com", { bimi: false }), null, "still hidden in spam once known");
  assert.deepEqual(asked, []);
  console.log("sender-logo: ok");
}
lookups().catch((error) => { console.error(error); process.exit(1); });
