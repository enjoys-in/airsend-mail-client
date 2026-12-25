// Run: node_modules/.bin/jiti "src/app/v2/(version-2)/(home)/files/_lib/drive-logic.test.ts"
import assert from "node:assert/strict";
import { mergeRecent, modifiedAfter, ownerQuery, purgeLabel, type OpenedFile } from "./drive-logic";
import { folderSearch, parseDashboardSearch } from "./views";

// search dates
const now = new Date(2026, 11, 25, 15, 30);
assert.equal(modifiedAfter("", now), undefined);
assert.equal(modifiedAfter("today", now), new Date(2026, 11, 25).toISOString());
assert.equal(modifiedAfter("year", now), new Date(2026, 0, 1).toISOString());
assert.equal(modifiedAfter("7d", now), new Date(now.getTime() - 7 * 86_400_000).toISOString());

// Recent: an open counts from when it happened, a change from its modifiedTime; one entry per file
const file = (id: string, modifiedTime: string) => ({ id, name: id, mimeType: "text/plain", type: "file", size: 1, parentId: "root", createdTime: "", modifiedTime }) as never;
const opened: OpenedFile[] = [
	{ id: "a", name: "a", mimeType: "", size: 1, modifiedTime: "2020-01-01T00:00:00Z", parentId: "root", openedAt: Date.parse("2026-12-24T00:00:00Z") },
	{ id: "local-only", name: "l", mimeType: "", size: 1, modifiedTime: "", parentId: "x", openedAt: Date.parse("2026-12-20T00:00:00Z") },
];
const merged = mergeRecent(opened, [file("b", "2026-12-23T00:00:00Z"), file("a", "2020-01-01T00:00:00Z")]);
assert.deepEqual(
	merged.map(f => f.id),
	["a", "b", "local-only"]
);
assert.equal(merged[0].openedAt, Date.parse("2026-12-24T00:00:00Z"));
assert.equal(merged[2].type, "file");

// the Owner filter's query value
assert.equal(ownerQuery(undefined), undefined);
assert.equal(ownerQuery(""), undefined);
assert.equal(ownerQuery(" Me "), "me");
assert.equal(ownerQuery("Ana@Example.COM "), "ana@example.com");
assert.equal(ownerQuery("ana@exam"), undefined, "a half-typed address is not sent");
assert.equal(ownerQuery("not an email"), undefined);

// Trash retention text
assert.equal(purgeLabel("2026-12-25T23:00:00", now), "Deleted for good today");
assert.equal(purgeLabel("2026-12-26T01:00:00", now), "Deleted for good tomorrow");
assert.equal(purgeLabel("2027-01-24T00:00:00", now), "Deleted for good in 30 days");
assert.equal(purgeLabel("not a date", now), "");

// view links
assert.deepEqual(parseDashboardSearch({ view: "trash", folderId: "f1", q: 12 }), {
	folderId: "f1",
	type: undefined,
	id: undefined,
	view: "trash",
	q: "12",
	stype: undefined,
	mod: undefined,
	owner: undefined,
});
assert.equal(parseDashboardSearch({ view: "search", owner: "me" }).owner, "me");
assert.equal(parseDashboardSearch({ view: "nope" }).view, undefined, "an unknown view is a folder");
assert.equal(parseDashboardSearch({ q: "" }).q, "", "an empty search stays a search");
assert.deepEqual(folderSearch("root"), {});
assert.deepEqual(folderSearch("abc"), { folderId: "abc" });

console.log("drive-logic: ok");
