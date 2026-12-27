import assert from "node:assert/strict";
import { addressOf, describeWarning, domainOf, externalRecipients, sendWarnings } from "./send-checks";

const base = { subject: "Hello", bodyText: "Hi there", attachmentCount: 0, recipients: ["bob@acme.com"], from: "Ann <ann@acme.com>" };
const kinds = (input: Parameters<typeof sendWarnings>[0]) => sendWarnings(input).map((w) => w.kind);

assert.deepEqual(kinds(base), []);
assert.equal(addressOf("Bob B <Bob@Acme.com>"), "bob@acme.com");
assert.equal(domainOf("x@sub.acme.com"), "sub.acme.com");

// attachment reminder: only when nothing is attached
assert.deepEqual(kinds({ ...base, bodyText: "Please see the attached invoice." }), ["attachment"]);
assert.deepEqual(kinds({ ...base, bodyText: "I've attached the report" }), ["attachment"]);
assert.deepEqual(kinds({ ...base, bodyText: "PFA" }), ["attachment"]);
assert.deepEqual(kinds({ ...base, bodyText: "Please see the attached invoice.", attachmentCount: 1 }), []);
assert.deepEqual(kinds({ ...base, bodyText: "I'm attaching great importance to this" }), ["attachment"]);
assert.deepEqual(kinds({ ...base, bodyText: "Let's meet at the attic" }), []);

// subject
assert.deepEqual(kinds({ ...base, subject: "  " }), ["subject"]);

// external recipients: own domain and its subdomains are internal, so are the org's domains
assert.deepEqual(kinds({ ...base, recipients: ["c@eu.acme.com", "Dee <d@ACME.com>"] }), []);
const ext = sendWarnings({ ...base, recipients: ["x@gmail.com", "y@other.org", "z@gmail.com"] });
assert.deepEqual(ext, [{ kind: "external", domains: ["gmail.com", "other.org"] }]);
assert.equal(describeWarning(ext[0]), "It goes outside your organisation, to gmail.com, other.org.");
assert.deepEqual(kinds({ ...base, recipients: ["p@partner.io"], internalDomains: ["partner.io"] }), []);
// a look-alike domain is not a subdomain
assert.deepEqual(kinds({ ...base, recipients: ["p@notacme.com"] }), ["external"]);

assert.deepEqual(externalRecipients(["Bob <BOB@gmail.com>", "bob@gmail.com", "c@eu.acme.com", "p@partner.io", "typing"], base.from, ["partner.io"]), ["bob@gmail.com"]);
assert.deepEqual(externalRecipients(["bob@gmail.com"], ""), []);

// AI text and uploads
assert.deepEqual(kinds({ ...base, hasUnreviewedAi: true, uploading: 2 }), ["uploading", "ai"]);
assert.equal(describeWarning({ kind: "uploading", count: 1 }), "1 file is still uploading and would be left out.");

console.log("send-checks: ok");
