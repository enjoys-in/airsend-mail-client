// Run: node_modules/.bin/jiti "src/app/v2/(version-2)/(home)/files/_lib/zip/zip-roundtrip.test.ts"
// A ZIP made the way "Download as ZIP" makes it (client-zip, drained by zip-sink) is read back by zip-reader, the way
// "Upload ZIP and extract" reads it, and planned by extract-plan.
import assert from "node:assert/strict";
import { makeZip } from "client-zip";
import { drainZip } from "./zip-sink";
import { canInflate, openZipEntry, readZipEntries, zipEntryFile } from "./zip-reader";
import { planTree } from "./extract-plan";
import { planZipEntries } from "./zip-plan";

async function main() {
	const text = "hello ".repeat(1000);
	const entries = planZipEntries([
		{
			name: "Photos",
			folder: true,
			ref: "",
			children: [
				{ name: "a.txt", folder: false, ref: text },
				{ name: "A.TXT", folder: false, ref: "second" },
				{ name: "empty", folder: true, ref: "", children: [] },
			],
		},
		{ name: "ünïcödé.txt", folder: false, ref: "utf8" },
	]);
	async function* inputs() {
		for (const e of entries) {
			if (e.folder) yield { name: e.name, lastModified: new Date("2024-05-06T07:08:10Z") };
			else yield { name: e.name, lastModified: new Date("2024-05-06T07:08:10Z"), input: new Blob([e.ref]).stream() };
		}
		// a deflated entry and the clutter the extract planner must skip
		yield { name: "deflated.txt", input: text, compress: true };
		yield { name: "__MACOSX/Photos/._a.txt", input: "fork" };
		yield { name: "../escape.txt", input: "evil" };
	}
	const blob = (await drainZip(makeZip(inputs(), { compress: ["text/plain"] }), { kind: "memory" }, new AbortController().signal))!;
	assert.ok(blob.size > 0);

	const read = await readZipEntries(blob);
	assert.deepEqual(
		read.map(e => [e.name, e.dir]),
		[
			["Photos/", true],
			["Photos/a.txt", false],
			["Photos/A (1).TXT", false],
			["Photos/empty/", true],
			["ünïcödé.txt", false],
			["deflated.txt", false],
			["__MACOSX/Photos/._a.txt", false],
			["../escape.txt", false],
		]
	);
	const byName = new Map(read.map(e => [e.name, e]));

	// stored entries are slices of the ZIP; their bytes come back as they went in
	const a = await zipEntryFile(blob, byName.get("Photos/a.txt")!, "a.txt", "text/plain");
	assert.equal(await a.text(), text);
	assert.equal(a.name, "a.txt");
	assert.equal(await (await zipEntryFile(blob, byName.get("ünïcödé.txt")!, "u.txt")).text(), "utf8");

	// deflated entries are inflated by the platform
	const deflated = byName.get("deflated.txt")!;
	if (canInflate()) {
		assert.equal(deflated.method, 8, "client-zip compressed it");
		assert.ok(deflated.compressedSize < deflated.size);
		assert.equal(await new Response(await openZipEntry(blob, deflated)).text(), text);
		assert.equal(await (await zipEntryFile(blob, deflated, "d.txt")).text(), text);
	}

	// the extract plan of this archive: clutter and zip-slip left out
	const plan = planTree(read.map(e => ({ path: e.name, dir: e.dir, size: e.size, ref: e })));
	assert.deepEqual(plan.folders, [["Photos"], ["Photos", "empty"]]);
	assert.deepEqual(
		plan.files.map(f => [...f.dirs, f.name].join("/")),
		["Photos/a.txt", "Photos/A (1).TXT", "ünïcödé.txt", "deflated.txt"]
	);
	assert.deepEqual(
		plan.skipped.map(s => [s.path, s.reason]),
		[
			["__MACOSX/Photos/._a.txt", "system-file"],
			["../escape.txt", "unsafe-path"],
		]
	);

	// not a ZIP
	await assert.rejects(readZipEntries(new Blob(["just text, nothing else at all here"])), /isn't a ZIP/);

	console.log("zip-roundtrip: ok");
}

void main().catch(error => {
	console.error(error);
	process.exit(1);
});
