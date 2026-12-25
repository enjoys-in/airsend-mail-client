import { uniqueName, zipSegment } from "./names";

// The entries of a "Download as ZIP": selected files and folders (folders with everything under them) become ZIP
// paths that keep the folder structure. Names are made safe to extract anywhere, and two items whose names collide in
// one folder (also "A.txt" vs "a.txt", or after cleaning) get " (1)", " (2)"… Pure.

export interface ZipNode<T> {
	name: string;
	folder: boolean;
	ref: T;
	children?: ZipNode<T>[];
}

export interface ZipEntry<T> {
	/** "Photos/2024/a.jpg"; a folder ends with "/". */
	name: string;
	folder: boolean;
	ref: T;
}

/** Depth-first: each folder before what it holds, so even an empty folder is in the archive. */
export function planZipEntries<T>(roots: ZipNode<T>[]): ZipEntry<T>[] {
	const out: ZipEntry<T>[] = [];
	const walk = (nodes: ZipNode<T>[], prefix: string) => {
		const used = new Set<string>();
		for (const node of nodes) {
			const name = uniqueName(zipSegment(node.name), used, node.folder);
			if (node.folder) {
				const path = `${prefix}${name}/`;
				out.push({ name: path, folder: true, ref: node.ref });
				walk(node.children ?? [], path);
			} else {
				out.push({ name: `${prefix}${name}`, folder: false, ref: node.ref });
			}
		}
	};
	walk(roots, "");
	return out;
}

/**
 * The children of one folder as nodes, from its subtree listed as paths relative to it (["sub", "a.txt"]). A folder
 * the listing skipped is added from its children's paths; same-named folders at one place are one folder.
 */
export function nodesFromPaths<T>(items: { path: string[]; folder: boolean; ref: T }[], implicitRef: T): ZipNode<T>[] {
	const root: ZipNode<T> = { name: "", folder: true, ref: implicitRef, children: [] };
	const folders = new Map<string, ZipNode<T>>([["", root]]);
	const folderAt = (path: string[]): ZipNode<T> => {
		const key = path.join("/");
		const found = folders.get(key);
		if (found) return found;
		const parent = folderAt(path.slice(0, -1));
		const node: ZipNode<T> = { name: path[path.length - 1], folder: true, ref: implicitRef, children: [] };
		parent.children!.push(node);
		folders.set(key, node);
		return node;
	};
	// Folders first (at their depth), so a folder listed after its files keeps its own ref.
	const sorted = [...items].sort((a, b) => Number(b.folder) - Number(a.folder) || a.path.length - b.path.length);
	for (const item of sorted) {
		if (item.path.length === 0) continue;
		if (item.folder) {
			const key = item.path.join("/");
			const existing = folders.get(key);
			if (existing) continue;
			const parent = folderAt(item.path.slice(0, -1));
			const node: ZipNode<T> = { name: item.path[item.path.length - 1], folder: true, ref: item.ref, children: [] };
			parent.children!.push(node);
			folders.set(key, node);
		} else {
			folderAt(item.path.slice(0, -1)).children!.push({ name: item.path[item.path.length - 1], folder: false, ref: item.ref });
		}
	}
	return root.children!;
}

/** "Photos.zip" for one folder (or file), "<where> (3 items).zip" for several. */
export function zipFileName(roots: { name: string }[], where: string): string {
	if (roots.length === 1) return `${zipSegment(roots[0].name.replace(/\.zip$/i, ""))}.zip`;
	return `${zipSegment(where || "Files")} (${roots.length} items).zip`;
}

export interface ZipTotals {
	files: number;
	folders: number;
	bytes: number;
}

export function zipTotals<T>(entries: ZipEntry<T>[], sizeOf: (ref: T) => number): ZipTotals {
	let files = 0;
	let bytes = 0;
	for (const e of entries) {
		if (e.folder) continue;
		files++;
		const size = sizeOf(e.ref);
		if (Number.isFinite(size) && size > 0) bytes += size;
	}
	return { files, folders: entries.length - files, bytes };
}
