// Run: node_modules/.bin/jiti "src/app/v2/(version-2)/(home)/files/_lib/zip/zip-plan.test.ts"
import assert from "node:assert/strict";
import { nodesFromPaths, planZipEntries, zipFileName, zipTotals, type ZipNode } from "./zip-plan";

const file = (name: string, ref = name): ZipNode<string> => ({ name, folder: false, ref });
const folder = (name: string, children: ZipNode<string>[], ref = name): ZipNode<string> => ({ name, folder: true, ref, children });

// the folder structure is kept, each folder before its content, empty folders included
assert.deepEqual(
	planZipEntries([folder("Photos", [file("a.jpg"), folder("2024", [file("b.jpg")]), folder("empty", [])]), file("notes.txt")]).map(
		e => e.name
	),
	["Photos/", "Photos/a.jpg", "Photos/2024/", "Photos/2024/b.jpg", "Photos/empty/", "notes.txt"]
);

// collisions in one folder: case-insensitive, before the extension for files, after the name for folders
assert.deepEqual(
	planZipEntries([file("Report.pdf", "1"), file("report.PDF", "2"), file("Report.pdf", "3"), folder("Docs", [], "d1"), folder("docs", [file("x")], "d2")]).map(
		e => [e.name, e.ref]
	),
	[
		["Report.pdf", "1"],
		["report (1).PDF", "2"],
		["Report (2).pdf", "3"],
		["Docs/", "d1"],
		["docs (1)/", "d2"],
		["docs (1)/x", "x"],
	]
);
// the same name in different folders is no collision
assert.deepEqual(
	planZipEntries([folder("a", [file("x.txt")]), folder("b", [file("x.txt")])]).map(e => e.name),
	["a/", "a/x.txt", "b/", "b/x.txt"]
);

// names that are unsafe in a ZIP are cleaned, and collide after cleaning
assert.deepEqual(
	planZipEntries([file("a/b.txt"), file("a_b.txt"), file("../up"), file("CON"), file("what?.txt"), folder("..", [file("z")])]).map(e => e.name),
	["a_b.txt", "a_b (1).txt", ".._up", "_CON", "what_.txt", "untitled/", "untitled/z"]
);

// a subtree listed as relative paths becomes nodes (folders first, then files by depth)
const nodes = nodesFromPaths(
	[
		{ path: ["sub", "deep", "c.txt"], folder: false, ref: "c" },
		{ path: ["a.txt"], folder: false, ref: "a" },
		{ path: ["sub"], folder: true, ref: "sub" },
		{ path: ["empty"], folder: true, ref: "empty" },
		{ path: ["sub", "b.txt"], folder: false, ref: "b" },
	],
	"?"
);
assert.deepEqual(
	planZipEntries([folder("Top", nodes, "top")]).map(e => [e.name, e.ref]),
	[
		["Top/", "top"],
		["Top/sub/", "sub"],
		["Top/sub/b.txt", "b"],
		["Top/sub/deep/", "?"],
		["Top/sub/deep/c.txt", "c"],
		["Top/empty/", "empty"],
		["Top/a.txt", "a"],
	]
);

// archive names
assert.equal(zipFileName([{ name: "Photos" }], "My files"), "Photos.zip");
assert.equal(zipFileName([{ name: "backup.zip" }], "x"), "backup.zip");
assert.equal(zipFileName([{ name: "a" }, { name: "b" }], "Invoices"), "Invoices (2 items).zip");
assert.equal(zipFileName([{ name: "a" }, { name: "b" }], ""), "Files (2 items).zip");

// totals
const sizes: Record<string, number> = { a: 10, b: 5, c: Number.NaN };
assert.deepEqual(
	zipTotals(planZipEntries([folder("f", [file("a"), file("b"), file("c")])]), ref => sizes[ref] ?? 0),
	{ files: 3, folders: 1, bytes: 15 }
);

console.log("zip-plan: ok");
