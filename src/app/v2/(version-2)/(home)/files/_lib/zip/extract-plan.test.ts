// Run: node_modules/.bin/jiti "src/app/v2/(version-2)/(home)/files/_lib/zip/extract-plan.test.ts"
import assert from "node:assert/strict";
import { browserRelativePath, parseTreePath, planTree, type TreeInput } from "./extract-plan";
import { fitName, typeFromName, uniqueName, zipSegment } from "./names";

const f = (path: string, size = 1): TreeInput<string> => ({ path, dir: false, size, ref: path });
const d = (path: string): TreeInput<string> => ({ path, dir: true, size: 0, ref: path });

// zip-slip: nothing outside the target is ever created
for (const evil of ["../evil.sh", "a/../../evil.sh", "a/b/../c.txt", "/etc/passwd", "\\\\server\\share\\x", "C:\\Windows\\x.dll", "c:x", "..\\x"]) {
	assert.deepEqual(parseTreePath(evil), { skip: "unsafe-path" }, evil);
}
assert.deepEqual(parseTreePath("./a/./b.txt"), { segments: ["a", "b.txt"] }, "'.' segments are dropped");
assert.deepEqual(parseTreePath("a\\b\\c.txt"), { segments: ["a", "b", "c.txt"] }, "backslashes separate");
assert.deepEqual(parseTreePath("a//b/"), { segments: ["a", "b"] }, "empty segments are dropped");
assert.deepEqual(parseTreePath("a/\u0001\u0002/b"), { skip: "unsafe-path" }, "a segment of control characters only");
assert.deepEqual(parseTreePath("a/x\u0000y.txt"), { segments: ["a", "xy.txt"] }, "control characters are removed");
assert.deepEqual(parseTreePath(""), { skip: "unsafe-path" });

// macOS and Windows clutter
const plan = planTree([
	f("__MACOSX/photos/._a.jpg"),
	f("photos/__MACOSX/x"),
	f("photos/.DS_Store"),
	f("photos/Thumbs.db"),
	f("photos/a.jpg", 10),
	f("photos/2024/b.jpg", 20),
	d("photos/empty/"),
	f("readme.txt", 5),
	f("../escape.txt"),
]);
assert.deepEqual(plan.folders, [["photos"], ["photos", "2024"], ["photos", "empty"]], "parents first, empty folders kept");
assert.deepEqual(
	plan.files.map(x => [x.dirs.join("/"), x.name]),
	[
		["photos", "a.jpg"],
		["photos/2024", "b.jpg"],
		["", "readme.txt"],
	]
);
assert.equal(plan.totalBytes, 35);
assert.deepEqual(
	plan.skipped.map(s => [s.path, s.reason]),
	[
		["__MACOSX/photos/._a.jpg", "system-file"],
		["photos/__MACOSX/x", "system-file"],
		["photos/.DS_Store", "system-file"],
		["photos/Thumbs.db", "system-file"],
		["../escape.txt", "unsafe-path"],
	]
);

// duplicates and file/folder clashes
const clash = planTree([f("a"), f("a/b.txt"), f("x.txt"), f("x.txt"), f("dir\\y.txt"), f("dir/y.txt")]);
assert.deepEqual(
	clash.skipped.map(s => [s.path, s.reason]),
	[
		["a", "conflict"],
		["x.txt", "duplicate"],
		["dir/y.txt", "duplicate"],
	]
);
assert.equal(clash.files.length, 3);

// names longer than the service allows are cut, keeping the extension
const long = `${"n".repeat(150)}.pdf`;
const fitted = planTree([f(`${"d".repeat(120)}/${long}`)]);
assert.equal(fitted.folders[0][0].length, 100);
assert.equal(fitted.files[0].name.length, 100);
assert.ok(fitted.files[0].name.endsWith(".pdf"));
assert.equal(fitName("short.txt"), "short.txt");

// paths the browser gives
assert.equal(browserRelativePath({ name: "a.txt", webkitRelativePath: "Folder/sub/a.txt" }), "Folder/sub/a.txt");
assert.equal(browserRelativePath({ name: "a.txt", path: "/Folder/a.txt" }), "Folder/a.txt", "react-dropzone's leading slash");
assert.equal(browserRelativePath({ name: "a.txt", path: "./a.txt" }), "a.txt");
assert.equal(browserRelativePath({ name: "a.txt", webkitRelativePath: "" }), "a.txt");

// name helpers shared with the ZIP planner
const used = new Set<string>();
assert.equal(uniqueName("a.txt", used, false), "a.txt");
assert.equal(uniqueName("A.TXT", used, false), "A (1).TXT", "case-insensitive");
assert.equal(uniqueName("a.txt", used, false), "a (2).txt");
assert.equal(uniqueName("a.txt", used, true), "a.txt (1)", "a folder keeps its dots");
assert.equal(zipSegment('re:port*?"<>|.txt'), "re_port______.txt");
assert.equal(zipSegment("CON"), "_CON");
assert.equal(zipSegment("nul.txt"), "_nul.txt");
assert.equal(zipSegment("trailing. . "), "trailing");
assert.equal(zipSegment(".."), "untitled");
assert.equal(zipSegment("a/b\\c"), "a_b_c");

// types of extracted files
assert.equal(typeFromName("Photo.JPG"), "image/jpeg");
assert.equal(typeFromName("notes"), "");
assert.equal(typeFromName(".bashrc"), "");

console.log("extract-plan: ok");
