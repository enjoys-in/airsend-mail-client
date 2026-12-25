// Run: bun "src/app/v2/(version-2)/(home)/files/_lib/files-search.test.ts"
import assert from "node:assert/strict";
import { parseFilesSearch, stringifyFilesSearch } from "./files-search";
import { parseDashboardSearch } from "./views";

// Written exactly as the files app's links always were (checked against TanStack Router's default serializer).
const cases: [Record<string, unknown>, string][] = [
	[{}, ""],
	[{ folderId: "123" }, "?folderId=%22123%22"],
	[{ folderId: "abc", view: "recent" }, "?folderId=abc&view=recent"],
	[{ q: "true" }, "?q=%22true%22"],
	[{ q: "hello world", stype: "image" }, "?q=hello+world&stype=image"],
	[{ q: "-5" }, "?q=%22-5%22"],
	[{ q: "{x" }, "?q=%7Bx"],
	[{ q: "null" }, "?q=%22null%22"],
	[{ q: "" }, "?q="],
	[{ owner: "me@example.com", mod: "7d" }, "?owner=me%40example.com&mod=7d"],
	[{ folderId: "folder/a b+c&d" }, "?folderId=folder%2Fa+b%2Bc%26d"],
	[{ id: undefined, folderId: "x" }, "?folderId=x"],
	[{ q: "1e3" }, "?q=%221e3%22"],
	[{ q: "007" }, "?q=007"],
];
for (const [search, query] of cases) {
	assert.equal(stringifyFilesSearch(search), query, JSON.stringify(search));
	const back = { ...search };
	for (const key in back) if (back[key] === undefined) delete back[key];
	assert.deepEqual({ ...parseFilesSearch(query) }, back, query);
}

// Old links: unquoted numbers and booleans read as such, JSON is parsed, repeated keys make a list.
assert.deepEqual({ ...parseFilesSearch("?folderId=123") }, { folderId: 123 });
assert.deepEqual({ ...parseFilesSearch("q=true&r=false") }, { q: true, r: false });
assert.deepEqual({ ...parseFilesSearch("?x=%7B%22a%22%3A1%7D") }, { x: { a: 1 } });
assert.deepEqual({ ...parseFilesSearch("?a=1&a=2") }, { a: [1, 2] });

// What the drive page reads from a link.
assert.deepEqual(parseDashboardSearch(parseFilesSearch("?view=search&q=%22123%22&owner=me")), {
	folderId: undefined,
	type: undefined,
	id: undefined,
	view: "search",
	q: "123",
	stype: undefined,
	mod: undefined,
	owner: "me",
});

console.log("files-search: ok");
