import type { File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import type { DriveProviderClient } from "@/app/v2/(version-2)/(home)/files/_utils/client";
import { handleUnauthorizedError } from "@/app/v2/(version-2)/(home)/files/_utils/client";

// Folder walks and folder creation for tree uploads and ZIP downloads, on the files service's existing endpoints:
// - GET /api/files answers one page (File[]); a newer service names the next page in `X-Next-Page-Token`.
// - POST /api/files creates a folder; a newer service answers the new folder (`file`), an older one only a message, and
//   the folder is then found by listing its parent.
// - GET /api/files/tree (newer service) lists a folder's whole subtree in pages; 404 on an older one, which is walked.
// Nothing here is cached: the lists the user sees are cached by useGetFiles.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FilesApi = any;

export const LIST_FIELDS = ["id", "name", "mimeType", "size", "modifiedTime", "webContentLink", "webViewLink"];
const PAGE_SIZE = 100;
/** Stops a runaway walk (a provider answering the same token again, a huge tree). */
const MAX_PAGES = 2000;

export const isFolderItem = (file: Pick<File, "type" | "mimeType">) =>
	file.type === "folder" || !!file.mimeType?.includes("folder");

export async function filesApi(clientPromise: Promise<DriveProviderClient>): Promise<FilesApi> {
	return (await clientPromise).api.files;
}

/** Every child of a folder, page by page. */
export async function listAllChildren(api: FilesApi, parentId: string, signal?: AbortSignal): Promise<File[]> {
	const all: File[] = [];
	const seen = new Set<string>();
	let pageToken: string | undefined;
	for (let page = 0; page < MAX_PAGES; page++) {
		signal?.throwIfAborted();
		const res: Response = await handleUnauthorizedError(
			() =>
				api.$get(
					{ query: { parentId, pageSize: String(PAGE_SIZE), pageToken, returnedValues: LIST_FIELDS } },
					{ init: { signal } }
				),
			"Failed to fetch files"
		);
		const items = (await res.json()) as File[];
		if (Array.isArray(items)) all.push(...items);
		const next = res.headers.get("X-Next-Page-Token");
		if (!next || seen.has(next)) break;
		seen.add(next);
		pageToken = next;
	}
	return all;
}

/** Creates a folder and answers its id. */
export async function createFolderGetId(api: FilesApi, name: string, parentId: string, signal?: AbortSignal) {
	const res: Response = await handleUnauthorizedError(
		() => api.$post({ query: { name, mimeType: "folder", parent: parentId } }, { init: { signal } }),
		"Failed to create folder"
	);
	const body = (await res.json().catch(() => null)) as { file?: { id?: string } } | null;
	if (body?.file?.id) return body.file.id;
	// An older service: the folder is the newest one of that name in the parent.
	const matches = (await listAllChildren(api, parentId, signal)).filter(f => isFolderItem(f) && f.name === name);
	const newest = matches.sort((a, b) => (Date.parse(b.modifiedTime ?? "") || 0) - (Date.parse(a.modifiedTime ?? "") || 0))[0];
	if (!newest?.id) throw new Error(`Folder "${name}" was created but could not be found`);
	return newest.id;
}

/** One item of a folder's subtree: `path` is relative to the folder (["sub", "a.txt"]), folders included. */
export interface TreeItem {
	path: string[];
	file: File;
}

export interface Subtree {
	items: TreeItem[];
	/** Stopped at the limit (20,000 items, or the service's 32 folder levels): what is listed is only part of it. */
	truncated: boolean;
}

interface TreeAnswer {
	entries?: { path?: string; id?: string; size?: number | string; mimeType?: string; modifiedTime?: string; type?: string }[];
	nextCursor?: string | null;
	truncated?: boolean;
}

/**
 * GET /api/files/tree?folderId=&limit=&cursor= (a newer service): `{ entries: [{ path, id, type, size, mimeType,
 * modifiedTime }], nextCursor, truncated }`, paths relative to the folder, folders ending in "/". Null when the service
 * has no such endpoint (404 on an older one; a missing folder is a 404 too, and the walk then says so).
 */
async function treeFromService(api: FilesApi, folderId: string, limit: number, signal?: AbortSignal): Promise<Subtree | null> {
	const tree = api.tree;
	if (!tree?.$get) return null;
	for (let attempt = 0; attempt < 2; attempt++) {
		const items: TreeItem[] = [];
		let cursor: string | undefined;
		let expired = false;
		for (let page = 0; page < MAX_PAGES; page++) {
			const res: Response = await tree.$get(
				{ query: { folderId, limit: "1000", ...(cursor ? { cursor } : {}) } },
				{ init: { signal } }
			);
			// 410 cursor_expired (a cursor lives 15 minutes): start again, once.
			if (res.status === 410) {
				expired = true;
				break;
			}
			if (res.status === 404 || res.status === 405 || res.status === 501) return null;
			if (!res.ok) throw new Error(`Failed to list the folder. Status: ${res.status}`);
			const body = (await res.json().catch(() => null)) as TreeAnswer | null;
			if (!body || !Array.isArray(body.entries)) return null;
			for (const e of body.entries) {
				if (!e.id || !e.path) continue;
				const path = e.path.split("/").filter(Boolean);
				if (path.length === 0) continue;
				const folder = e.type === "folder" || e.path.endsWith("/") || (!e.type && !!e.mimeType?.includes("folder"));
				items.push({
					path,
					file: {
						id: e.id,
						name: path[path.length - 1],
						mimeType: folder ? "folder" : (e.mimeType ?? "application/octet-stream"),
						type: folder ? "folder" : "file",
						size: Number(e.size ?? 0) || 0,
						modifiedTime: e.modifiedTime ?? "",
					} as File,
				});
				if (items.length >= limit) return { items, truncated: true };
			}
			if (body.truncated) return { items, truncated: true };
			if (!body.nextCursor || body.nextCursor === cursor) return { items, truncated: false };
			cursor = body.nextCursor;
		}
		if (!expired) return { items, truncated: true };
	}
	throw new Error("Listing the folder took too long. Please try again.");
}

/** Every file and folder under `folderId`, from the service's tree listing or by walking the folders one by one. */
export async function listSubtree(
	api: FilesApi,
	folderId: string,
	{ signal, limit = 20_000, onCount }: { signal?: AbortSignal; limit?: number; onCount?: (n: number) => void } = {}
): Promise<Subtree> {
	const fromService = await treeFromService(api, folderId, limit, signal).catch(error => {
		if (signal?.aborted) throw error;
		console.warn("[files] tree listing failed, walking the folders instead:", error);
		return null;
	});
	if (fromService) {
		onCount?.(fromService.items.length);
		return fromService;
	}

	const items: TreeItem[] = [];
	const queue: { id: string; path: string[] }[] = [{ id: folderId, path: [] }];
	while (queue.length) {
		const { id, path } = queue.shift()!;
		for (const child of await listAllChildren(api, id, signal)) {
			const childPath = [...path, child.name];
			items.push({ path: childPath, file: child });
			if (items.length >= limit) return { items, truncated: true };
			if (isFolderItem(child)) queue.push({ id: child.id, path: childPath });
		}
		onCount?.(items.length);
	}
	return { items, truncated: false };
}
