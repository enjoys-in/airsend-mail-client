// Run: node_modules/.bin/jiti "src/app/v2/(version-2)/(home)/files/_lib/file-types.test.ts"
import assert from "node:assert/strict";
import { fileGroupOf, matchesGroup, sortFiles } from "./file-types";

type F = { name: string; mimeType: string; type: "file" | "folder"; size: number; modifiedTime: string };
const f = (name: string, mimeType = "", size = 0, modifiedTime = "2024-01-01T00:00:00Z", type: "file" | "folder" = "file"): F => ({
	name,
	mimeType,
	type,
	size,
	modifiedTime,
});

// groups, by MIME type first, then by extension (S3 and Telegram often say octet-stream)
assert.equal(fileGroupOf(f("a", "image/png")), "image");
assert.equal(fileGroupOf(f("a.MOV", "application/octet-stream")), "video");
assert.equal(fileGroupOf(f("x", "folder", 0, "", "folder")), "folder");
assert.equal(fileGroupOf(f("x", "application/vnd.google-apps.folder")), "folder");
assert.equal(fileGroupOf(f("r.pdf", "application/pdf")), "pdf");
assert.equal(fileGroupOf(f("s.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")), "spreadsheet");
assert.equal(fileGroupOf(f("p.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation")), "presentation");
assert.equal(fileGroupOf(f("d.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")), "document");
assert.equal(fileGroupOf(f("a.zip", "application/zip")), "archive");
assert.equal(fileGroupOf(f("notes.txt", "text/plain")), "document");
assert.equal(fileGroupOf(f("main.go", "text/x-go")), "document");
assert.equal(fileGroupOf(f("blob", "application/octet-stream")), "other");

// filters, with the older "media" and the wide "document"
assert.ok(matchesGroup(f("a.mp3"), "media"));
assert.ok(matchesGroup(f("a.pdf"), "document"));
assert.ok(!matchesGroup(f("a.pdf"), "image"));
assert.ok(matchesGroup(f("anything"), undefined));

// folders first; numeric-aware names; ties by name
const list = [
	f("b10.txt", "text/plain", 5, "2024-03-01T00:00:00Z"),
	f("Zeta", "folder", 0, "2024-01-01T00:00:00Z", "folder"),
	f("b2.txt", "text/plain", 50, "2024-02-01T00:00:00Z"),
	f("alpha", "folder", 0, "2024-05-01T00:00:00Z", "folder"),
	f("a.png", "image/png", 50, "2024-04-01T00:00:00Z"),
];
const names = (by: "name" | "modified" | "size" | "type", desc = false) => sortFiles(list, { by, desc }).map(x => x.name);
assert.deepEqual(names("name"), ["alpha", "Zeta", "a.png", "b2.txt", "b10.txt"]);
assert.deepEqual(names("name", true), ["Zeta", "alpha", "b10.txt", "b2.txt", "a.png"]);
assert.deepEqual(names("modified", true), ["alpha", "Zeta", "a.png", "b10.txt", "b2.txt"]);
assert.deepEqual(names("size"), ["alpha", "Zeta", "b10.txt", "a.png", "b2.txt"], "same size: by name");
assert.deepEqual(names("type"), ["alpha", "Zeta", "b2.txt", "b10.txt", "a.png"], "document before image");
assert.equal(list[0].name, "b10.txt", "the input is not changed");

console.log("file-types: ok");
