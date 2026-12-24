// Run: npx tsx "src/app/v2/(version-2)/(home)/files/_lib/files-cache-sanitize.test.ts"
import assert from "node:assert/strict";
import { stripExpiringLinks } from "./files-cache-sanitize";

const created = new Date("2026-01-02T03:04:05Z");
const list = [
	{ id: "a", name: "a.pdf", webContentLink: "https://bucket/a?X-Amz-Signature=1", webViewLink: "https://drive/a", createdAt: created },
	{ id: "b", name: "b", providerMetadata: { nested: { downloadUrl: "https://x", keep: 1 } } },
];

const out = stripExpiringLinks(list);
assert.equal(out.length, 2);
assert.ok(!Object.keys(out[0]).includes("webContentLink"), "drops the direct download link");
assert.equal(out[0].webViewLink, "https://drive/a", "keeps the stable view link");
assert.ok(out[0].createdAt instanceof Date, "keeps dates as dates");
assert.deepEqual(out[1].providerMetadata, { nested: { keep: 1 } }, "strips nested links");
assert.ok("webContentLink" in list[0], "does not mutate the live query data");

assert.deepEqual(stripExpiringLinks({ token: "t", url: "u", name: "n" }), { name: "n" }, "drops share tokens and links");
assert.equal(stripExpiringLinks(null), null);
assert.equal(stripExpiringLinks(42), 42);
assert.deepEqual(stripExpiringLinks({ usedSpace: 1, totalSpace: 2 }), { usedSpace: 1, totalSpace: 2 });

console.log("files-cache-sanitize: ok");
