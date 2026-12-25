// Run: node_modules/.bin/jiti "src/app/v2/(version-2)/(home)/files/_lib/sharing.test.ts"
import assert from "node:assert/strict";
import { sharingLabel, sharingOf } from "./sharing";

// absent / malformed / nothing active: not shared
assert.equal(sharingOf({}), null);
assert.equal(sharingOf(null), null);
assert.equal(sharingOf({ sharing: "yes" }), null);
assert.equal(sharingOf({ sharing: { link: false, people: 0 } }), null);
assert.equal(sharingOf({ sharing: { link: "true", people: -1 } }), null);

// shared
assert.deepEqual(sharingOf({ sharing: { link: true, people: 0 } }), { link: true, people: 0 });
assert.deepEqual(sharingOf({ sharing: { people: 2.7 } }), { link: false, people: 2 });

assert.equal(sharingLabel({ link: true, people: 2 }), "Shared with 2 people · link on");
assert.equal(sharingLabel({ link: false, people: 1 }), "Shared with 1 person");
assert.equal(sharingLabel({ link: true, people: 0 }), "Anyone with the link");

console.log("sharing.test: ok");
