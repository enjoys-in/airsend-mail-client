// Run: node_modules/.bin/jiti "src/app/v2/(version-2)/u/compose/_components/recipient-split.test.ts"
import assert from "node:assert/strict";
import { hasRecipientSeparator, spaceEndsRecipient, splitRecipients } from "./recipient-split";

// The pasted list from the report: commas, no spaces
assert.deepEqual(
  splitRecipients("marion@reputationwarmup.com,klaus@teamtreet.com,lucas@outboundancy.com,elie.djemoun@dopetaste.com"),
  ["marion@reputationwarmup.com", "klaus@teamtreet.com", "lucas@outboundancy.com", "elie.djemoun@dopetaste.com"],
);
assert.deepEqual(splitRecipients("a@x.com, b@y.com  c@z.com"), ["a@x.com", "b@y.com", "c@z.com"], "commas and spaces");
assert.deepEqual(splitRecipients("a@x.com; b@y.com;"), ["a@x.com", "b@y.com"], "semicolons (Outlook)");
assert.deepEqual(splitRecipients("a@x.com\r\nb@y.com\n\nc@z.com\t d@w.com"), ["a@x.com", "b@y.com", "c@z.com", "d@w.com"], "one per line, tabs");
assert.deepEqual(
  splitRecipients("John Doe <john@x.com>, Jane <jane@y.com> b@y.com"),
  ["John Doe <john@x.com>", "Jane <jane@y.com>", "b@y.com"],
  "names with spaces stay with their address",
);
assert.deepEqual(splitRecipients('"Doe, John" <john@x.com>; a@x.com'), ['"Doe, John" <john@x.com>', "a@x.com"], "a comma in a quoted name");
assert.deepEqual(splitRecipients("  , ;\n "), [], "only separators");
assert.deepEqual(splitRecipients("a@x.com"), ["a@x.com"]);
assert.deepEqual(splitRecipients("not-an-address, b@y.com"), ["not-an-address", "b@y.com"], "invalid ones are kept (shown red)");

assert.equal(spaceEndsRecipient("a@x.com"), true);
assert.equal(spaceEndsRecipient("John"), false, "a name: the space is typed");
assert.equal(spaceEndsRecipient("John Doe <john@x"), false, "inside <address>");
assert.equal(spaceEndsRecipient('"Doe a@b'), false, "inside a quoted name");
assert.equal(spaceEndsRecipient("John <john@x.com>"), true);

assert.equal(hasRecipientSeparator("a@x.com"), false);
assert.equal(hasRecipientSeparator(" a@x.com \n"), false, "surrounding white space alone");
assert.equal(hasRecipientSeparator("a@x.com,b@y.com"), true);
assert.equal(hasRecipientSeparator("a@x.com\nb@y.com"), true);

console.log("recipient-split.test: ok");
