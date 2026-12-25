// Run: npx tsx "src/app/v2/(version-2)/(home)/files/_lib/files-cache-keys.test.ts"
import assert from "node:assert/strict";
import { filesCacheKey, filesCachePrefix } from "./files-cache-keys";

const me = { email: " Me@X.com ", orgId: "org_1" };

// scoped by the signed-in address (lower-cased) and the organization
assert.equal(filesCacheKey(me, "files:list", ["telegram", "acc1", "root"]), "me@x.com::files:list::org_1/telegram/acc1/root/");
assert.equal(filesCacheKey(me, "files:accounts", []), "me@x.com::files:accounts::org_1/");
assert.notEqual(
	filesCacheKey(me, "files:list", ["telegram", "acc1", "root"]),
	filesCacheKey({ ...me, orgId: "org_2" }, "files:list", ["telegram", "acc1", "root"]),
	"another organization never shares an entry"
);
assert.notEqual(
	filesCacheKey(me, "files:list", ["telegram", "acc1", "root"]),
	filesCacheKey(me, "files:list", ["s3", "acc1", "root"]),
	"another provider never shares an entry"
);

// ids are encoded, so they can't run into the next part
assert.equal(filesCacheKey(me, "files:list", ["s3", "a/b", "x::y"]), "me@x.com::files:list::org_1/s3/a%2Fb/x%3A%3Ay/");
assert.equal(filesCacheKey(me, "files:pinned", ["s3", undefined]), "me@x.com::files:pinned::org_1/s3//");

// a storage account's prefix covers its folders and its own entries, and no other account's
const prefix = filesCachePrefix(me, "files:list", ["telegram", "acc1"]);
assert.ok(filesCacheKey(me, "files:list", ["telegram", "acc1", "root"]).startsWith(prefix));
assert.ok(filesCacheKey(me, "files:list", ["telegram", "acc1"]).startsWith(prefix));
assert.ok(!filesCacheKey(me, "files:list", ["telegram", "acc10", "root"]).startsWith(prefix), "acc1 never matches acc10");

console.log("files-cache-keys: ok");
