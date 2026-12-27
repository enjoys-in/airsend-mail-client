// Run: bun src/lib/mail/sender-logo.test.ts
import assert from "node:assert/strict";
import { bimiLogoUrl, isRealFavicon, senderDomain } from "./sender-logo";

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
console.log("sender-logo: ok");
