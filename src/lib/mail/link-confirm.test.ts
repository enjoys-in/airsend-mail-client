// Run: node_modules/.bin/jiti src/lib/mail/link-confirm.test.ts
import assert from "node:assert/strict";
import { linkConfirm, misleadingHost } from "./link-confirm";

// The text shows one site, the link goes to another: warn
assert.equal(misleadingHost("www.paypal.com", "https://evil.example/login"), "www.paypal.com");
assert.equal(misleadingHost("https://bank.com/account", "https://bank.com.attacker.io/"), "bank.com");
// Same site (www. or not, any path or case): no warning
assert.equal(misleadingHost("https://airsend.in/h-panel/metrics", "https://airsend.in/h-panel/metrics?id=1"), null);
assert.equal(misleadingHost("WWW.Airsend.in", "https://airsend.in/"), null);
// Text that isn't an address: nothing to compare
assert.equal(misleadingHost("View Message Details", "https://airsend.in/h-panel/metrics?id=1"), null);
assert.equal(misleadingHost("", "https://x.com"), null);
assert.equal(misleadingHost("click here: bank.com", "https://x.com"), null);

// The dialog's store: ask shows the link, close clears it, subscribers hear both
let heard = 0;
const off = linkConfirm.subscribe(() => heard++);
linkConfirm.ask({ href: "https://airsend.in/x", text: "View" });
assert.deepEqual(linkConfirm.get(), { href: "https://airsend.in/x", text: "View" });
linkConfirm.close();
assert.equal(linkConfirm.get(), null);
assert.equal(heard, 2);
off();

console.log("link-confirm.test: ok");
