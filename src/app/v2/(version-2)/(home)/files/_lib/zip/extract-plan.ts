import { cleanSegment, fitName } from "./names";

// What a tree upload creates: the folders (parents first) and the files with the folder each goes into. Used by "Upload
// ZIP and extract" (paths from the archive) and by folder upload / dropping a folder (paths from the browser). Pure.
//
// Guards: a path that is absolute ("/etc/x", "C:\x", "\\server\x") or climbs out with ".." is never created (zip-slip);
// macOS's "__MACOSX/" resource forks and ".DS_Store", and Windows' "Thumbs.db" / "desktop.ini", are skipped.

export interface TreeInput<T> {
	/** "a/b/c.txt"; backslashes count as separators. A folder may end with "/". */
	path: string;
	/** A folder entry (an empty folder in a ZIP); files imply their folders anyway. */
	dir: boolean;
	size: number;
	ref: T;
}

export interface PlannedFile<T> {
	/** The folders, from the upload target down, the file goes into ([] = the target itself). */
	dirs: string[];
	name: string;
	size: number;
	ref: T;
}

export type SkipReason = "unsafe-path" | "system-file" | "duplicate" | "conflict";

export interface TreePlan<T> {
	/** Every folder to create or reuse, parents before children. */
	folders: string[][];
	files: PlannedFile<T>[];
	skipped: { path: string; reason: SkipReason }[];
	totalBytes: number;
}

const SYSTEM_FILES = new Set([".ds_store", "thumbs.db", "desktop.ini"]);
const MAC_FORKS = "__macosx";

type Parsed = { segments: string[] } | { skip: SkipReason };

/** Splits and checks one path. */
export function parseTreePath(path: string): Parsed {
	const p = path.replace(/\\/g, "/");
	// Absolute: "/x", "//server/x", "C:/x" or "C:x" (a drive letter).
	if (p.startsWith("/") || /^[a-zA-Z]:/.test(p)) return { skip: "unsafe-path" };
	const segments: string[] = [];
	for (const raw of p.split("/")) {
		if (raw === "" || raw === ".") continue;
		if (raw === "..") return { skip: "unsafe-path" };
		const segment = cleanSegment(raw);
		// Only control characters or spaces, or something that turns into "." / ".." once cleaned.
		if (!segment || segment === "." || segment === "..") return { skip: "unsafe-path" };
		segments.push(fitName(segment));
	}
	if (segments.length === 0) return { skip: "unsafe-path" };
	if (segments.some(s => s.toLowerCase() === MAC_FORKS)) return { skip: "system-file" };
	return { segments };
}

const keyOf = (segments: string[]) => segments.join("/");

export function planTree<T>(inputs: TreeInput<T>[]): TreePlan<T> {
	const skipped: TreePlan<T>["skipped"] = [];
	const folderKeys = new Map<string, string[]>();
	const addFolders = (segments: string[]) => {
		for (let i = 1; i <= segments.length; i++) {
			const chain = segments.slice(0, i);
			const key = keyOf(chain);
			if (!folderKeys.has(key)) folderKeys.set(key, chain);
		}
	};

	const candidates: { segments: string[]; input: TreeInput<T> }[] = [];
	for (const input of inputs) {
		const parsed = parseTreePath(input.path);
		if ("skip" in parsed) {
			skipped.push({ path: input.path, reason: parsed.skip });
			continue;
		}
		const { segments } = parsed;
		if (input.dir) {
			addFolders(segments);
			continue;
		}
		if (SYSTEM_FILES.has(segments[segments.length - 1].toLowerCase())) {
			skipped.push({ path: input.path, reason: "system-file" });
			continue;
		}
		addFolders(segments.slice(0, -1));
		candidates.push({ segments, input });
	}

	const files: PlannedFile<T>[] = [];
	const fileKeys = new Set<string>();
	let totalBytes = 0;
	for (const { segments, input } of candidates) {
		const key = keyOf(segments);
		// A file named like a folder of the same tree ("a" and "a/b.txt"): the folder wins.
		if (folderKeys.has(key)) {
			skipped.push({ path: input.path, reason: "conflict" });
			continue;
		}
		if (fileKeys.has(key)) {
			skipped.push({ path: input.path, reason: "duplicate" });
			continue;
		}
		fileKeys.add(key);
		const size = Number.isFinite(input.size) && input.size > 0 ? input.size : 0;
		totalBytes += size;
		files.push({ dirs: segments.slice(0, -1), name: segments[segments.length - 1], size, ref: input.ref });
	}

	const folders = [...folderKeys.values()].sort((a, b) => a.length - b.length || keyOf(a).localeCompare(keyOf(b)));
	return { folders, files, skipped, totalBytes };
}

/** The path of a file the browser gave (folder input, dropped folder), relative to what the user picked. */
export function browserRelativePath(file: { name: string; webkitRelativePath?: string; path?: string; relativePath?: string }) {
	const raw = file.webkitRelativePath || file.relativePath || file.path || file.name;
	// react-dropzone writes "/folder/a.txt" or "./a.txt": those are relative to the drop, not absolute.
	return raw.replace(/^\.?\/+/, "") || file.name;
}

export const SKIP_REASON_LABEL: Record<SkipReason, string> = {
	"unsafe-path": "unsafe path",
	"system-file": "system file",
	duplicate: "duplicate",
	conflict: "a folder has the same name",
};
