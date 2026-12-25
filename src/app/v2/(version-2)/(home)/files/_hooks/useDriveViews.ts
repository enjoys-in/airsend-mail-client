import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { filesApi } from "@/app/v2/(version-2)/(home)/files/_lib/drive-walk";
import { usePersistedQuery } from "@/app/v2/(version-2)/(home)/files/_lib/files-list-cache";
import { filesCacheKey } from "@/app/v2/(version-2)/(home)/files/_lib/files-cache-keys";
import { filesCacheScope } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { dropCachedBlob } from "@/lib/blob-cache";
import { load, setCached } from "@/lib/cache";
import type { File, FileSharing } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { filesBlobScope } from "./useFileOperations";
import { mergeRecent, modifiedAfter, ownerQuery, type OpenedFile, type RecentFile } from "@/app/v2/(version-2)/(home)/files/_lib/drive-logic";

export { mergeRecent, modifiedAfter, type OpenedFile, type RecentFile };

// The Drive-like views of a storage account, on the files service's newer endpoints: Trash, search, Recent and the
// Photos & videos gallery. Every list is an array under ["files", provider, account, "@<view>", …], so uploads,
// deletes and renames that refresh the account's lists refresh these too, and an optimistic delete takes the item out
// of them. Each is kept in IndexedDB (files:<view>) like the folder lists. An older service answers 404: the view
// says so, and Trash isn't offered.

/** A 404 from a service without the endpoint. */
export class NotSupported extends Error {
	constructor() {
		super("This storage service doesn't support this yet");
		this.name = "NotSupported";
	}
}

async function json<T>(res: Response, what: string): Promise<T> {
	if (res.status === 404 || res.status === 405 || res.status === 501) throw new NotSupported();
	if (!res.ok) {
		const body = (await res.json().catch(() => null)) as { message?: string } | null;
		throw new Error(body?.message || `${what} failed (${res.status})`);
	}
	return (await res.json()) as T;
}

const noRetryOnMissing = (count: number, error: unknown) => !(error instanceof NotSupported) && count < 2;

function useAccount() {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	return { clientPromise, providerId, accountId, ready: !!providerId && !!accountId };
}

// ---------------------------------------------------------------- Trash

export interface TrashEntry {
	/** The trash entry (restore / delete for good). */
	id: string;
	/** The item's id while in the trash (S3 renames it): not for downloads or thumbnails. */
	fileId: string;
	originalId: string;
	originalParentId: string | null;
	name: string;
	type: "file" | "folder";
	mimeType: string | null;
	size: number;
	trashedBy: string;
	trashedAt: string;
	purgeAt: string;
	/** Its links and people, kept while it is in the trash (absent when not shared). */
	sharing?: FileSharing;
}

export const TRASH_RETENTION_DAYS = 30;
const TRASH_PAGES = 20;

/** The trash, newest first (whole: up to 20 pages of 100). `supported` is false on an older service. */
export function useTrash(enabled = true, persist = true) {
	const { clientPromise, providerId, accountId, ready } = useAccount();
	const queryKey = ["files", providerId, accountId, "@trash"];
	usePersistedQuery(queryKey, { ns: "files:trash", parts: [providerId, accountId] }, ready && enabled && persist);
	const query = useQuery({
		queryKey,
		queryFn: async ({ signal }) => {
			const api = await filesApi(clientPromise);
			const items: TrashEntry[] = [];
			let pageToken: string | undefined;
			for (let page = 0; page < TRASH_PAGES; page++) {
				const body = await json<{ items?: TrashEntry[]; nextPageToken?: string | null }>(
					await api.trash.$get({ query: { pageSize: "100", ...(pageToken ? { pageToken } : {}) } }, { init: { signal } }),
					"Loading the trash"
				);
				items.push(...(body.items ?? []));
				if (!body.nextPageToken || body.nextPageToken === pageToken) break;
				pageToken = body.nextPageToken;
			}
			return items;
		},
		enabled: ready && enabled,
		retry: noRetryOnMissing,
		staleTime: 30_000,
	});
	const supported = !(query.error instanceof NotSupported);
	return { ...query, supported };
}

/**
 * Whether deleting moves to the trash here (known once the trash has answered; false until then and on 404). Shares
 * the trash query (one request for every caller); the sidebar keeps its stored copy.
 */
export function useTrashSupported() {
	const { data, error } = useTrash(true, false);
	return data !== undefined && !(error instanceof NotSupported);
}

export function useTrashActions() {
	const queryClient = useQueryClient();
	const { clientPromise, providerId, accountId } = useAccount();
	const refresh = () => queryClient.invalidateQueries({ queryKey: ["files", providerId, accountId] });
	const removeFromTrash = (ids: string[]) =>
		queryClient.setQueryData<TrashEntry[]>(["files", providerId, accountId, "@trash"], old =>
			old?.filter(e => !ids.includes(e.id))
		);

	const restore = useMutation({
		mutationFn: async (entry: Pick<TrashEntry, "id" | "name">) => {
			const api = await filesApi(clientPromise);
			return json<{ file?: File }>(await api.trash[":id"].restore.$post({ param: { id: entry.id } }), "Restoring");
		},
		onMutate: entry => removeFromTrash([entry.id]),
		onSuccess: (answer, entry) =>
			toast.success(
				answer.file?.name && answer.file.name !== entry.name ? `Restored as "${answer.file.name}"` : `"${entry.name}" restored`
			),
		onError: error => toast.error(error instanceof Error ? error.message : "Could not restore"),
		onSettled: refresh,
	});

	const purge = useMutation({
		mutationFn: async (entry: Pick<TrashEntry, "id" | "fileId">) => {
			const api = await filesApi(clientPromise);
			const answer = await json<{ leftBehind?: { message?: string } }>(
				await api.trash[":id"].$delete({ param: { id: entry.id } }),
				"Deleting"
			);
			void dropCachedBlob(filesBlobScope(providerId, accountId), entry.fileId);
			return answer;
		},
		onMutate: entry => removeFromTrash([entry.id]),
		onSuccess: answer => {
			if (answer.leftBehind?.message) toast.warning(answer.leftBehind.message);
			else toast.success("Deleted for good");
		},
		onError: error => toast.error(error instanceof Error ? error.message : "Could not delete"),
		onSettled: refresh,
	});

	/** Empty trash: the service handles 200 entries per call; called again while some remain and some went. */
	const empty = useMutation({
		mutationFn: async () => {
			const api = await filesApi(clientPromise);
			let purged = 0;
			let failed = 0;
			const warnings = new Set<string>();
			for (let round = 0; round < 100; round++) {
				const answer = await json<{
					purged?: number;
					failed?: unknown[];
					leftBehind?: { message?: string }[];
					remaining?: number;
				}>(await api.trash.$delete(), "Emptying the trash");
				purged += answer.purged ?? 0;
				failed = answer.failed?.length ?? 0;
				for (const l of answer.leftBehind ?? []) if (l?.message) warnings.add(l.message);
				if (!answer.remaining || !answer.purged) break;
			}
			return { purged, failed, warnings: [...warnings] };
		},
		onSuccess: ({ purged, failed, warnings }) => {
			warnings.forEach(w => toast.warning(w));
			if (failed > 0) toast.error(`${failed === 1 ? "1 item" : `${failed} items`} could not be deleted`);
			else toast.success(purged === 1 ? "1 item deleted for good" : `${purged} items deleted for good`);
		},
		onError: error => toast.error(error instanceof Error ? error.message : "Could not empty the trash"),
		onSettled: refresh,
	});

	return { restore, purge, empty };
}

// ---------------------------------------------------------------- Search

export type { SearchModified } from "@/app/v2/(version-2)/(home)/files/_lib/drive-logic";
import type { SearchModified } from "@/app/v2/(version-2)/(home)/files/_lib/drive-logic";

export interface SearchFilters {
	q: string;
	/** A service search group (folder, image, video, audio, pdf, spreadsheet, presentation, document, archive). */
	type: string;
	modified: SearchModified;
	/** Owner filter: "" (anyone), "me" or an email. */
	owner?: string;
}

interface SearchPage {
	items?: File[];
	nextPageToken?: string | null;
	partial?: boolean;
}

/** All results up to `max`, page by page (S3 answers part of the bucket per page, `partial`). */
async function searchAll(
	clientPromise: Promise<unknown>,
	query: Record<string, string>,
	max: number,
	signal?: AbortSignal
): Promise<{ items: File[]; more: boolean; limited: boolean }> {
	const api = await filesApi(clientPromise as never);
	const items: File[] = [];
	const seen = new Set<string>();
	let pageToken: string | undefined;
	for (let page = 0; page < 50 && items.length < max; page++) {
		const body = await json<SearchPage>(
			await api.search.$get({ query: { ...query, pageSize: "100", ...(pageToken ? { pageToken } : {}) } }, { init: { signal } }),
			"Search"
		);
		for (const item of body.items ?? []) {
			if (seen.has(item.id)) continue;
			seen.add(item.id);
			items.push(item);
		}
		// Partial without a next page: the service could not look everywhere (an S3 scan's limit, or the owner filter
		// matching through the 90-day activity log), so some matches may be missing.
		if (!body.nextPageToken || body.nextPageToken === pageToken) return { items, more: false, limited: !!body.partial };
		pageToken = body.nextPageToken;
	}
	return { items, more: true, limited: false };
}

/** Name search over the whole account, with type and date filters. Results: the first `limit` matches. */
export function useFileSearch(filters: SearchFilters, limit: number) {
	const { clientPromise, providerId, accountId, ready } = useAccount();
	const owner = ownerQuery(filters.owner);
	const active = !!(filters.q.trim() || filters.type || filters.modified || owner);
	const searchKey = JSON.stringify([filters.q.trim(), filters.type, filters.modified, owner ?? "", limit]);
	const query = useQuery({
		queryKey: ["files", providerId, accountId, "@search", filters.q.trim(), filters.type, filters.modified, owner ?? "", limit],
		queryFn: async ({ signal }) => {
			const after = modifiedAfter(filters.modified);
			const { items, more, limited } = await searchAll(
				clientPromise,
				{
					q: filters.q.trim(),
					...(filters.type ? { type: filters.type } : {}),
					...(after ? { modifiedAfter: after } : {}),
					...(owner ? { owner } : {}),
				},
				limit,
				signal
			);
			moreBySearch.set(searchKey, more);
			limitedBySearch.set(searchKey, limited);
			return items;
		},
		enabled: ready && active,
		retry: noRetryOnMissing,
		staleTime: 30_000,
		placeholderData: prev => prev,
	});
	return {
		...query,
		more: moreBySearch.get(searchKey) ?? false,
		/** Some matches may be missing (see searchAll). */
		limited: limitedBySearch.get(searchKey) ?? false,
		active,
	};
}
const moreBySearch = new Map<string, boolean>();
const limitedBySearch = new Map<string, boolean>();

// ---------------------------------------------------------------- Recent searches (this device)

const RECENT_SEARCHES = 8;
const recentSearchKey = () => `files:recent-searches:${filesCacheScope()?.email.toLowerCase() ?? "-"}`;

export function readRecentSearches(): string[] {
	try {
		const list = JSON.parse(window.localStorage.getItem(recentSearchKey()) ?? "[]");
		return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").slice(0, RECENT_SEARCHES) : [];
	} catch {
		return [];
	}
}

export function rememberSearch(q: string): void {
	const text = q.trim();
	if (!text) return;
	try {
		const next = [text, ...readRecentSearches().filter(s => s.toLowerCase() !== text.toLowerCase())].slice(0, RECENT_SEARCHES);
		window.localStorage.setItem(recentSearchKey(), JSON.stringify(next));
	} catch {
		// private mode
	}
}

export function forgetRecentSearches(): void {
	try {
		window.localStorage.removeItem(recentSearchKey());
	} catch {
		// private mode
	}
}

// ---------------------------------------------------------------- Recently opened (this device) and Recent

const OPENED_MAX = 50;
const openedListeners = new Set<() => void>();

function openedKey(providerId: string | null, accountId: string | null) {
	const scope = filesCacheScope();
	return scope && providerId && accountId ? filesCacheKey(scope, "files:opened", [providerId, accountId]) : null;
}

/** Remembers that a file was opened (viewer, download), on this device, for Recent. Never its links. */
export async function recordOpened(providerId: string | null, accountId: string | null, file: File): Promise<void> {
	const key = openedKey(providerId, accountId);
	if (!key || file.type === "folder") return;
	try {
		const stored = await load(key);
		const list = (stored.has && Array.isArray(stored.data) ? stored.data : []) as OpenedFile[];
		const entry: OpenedFile = {
			id: file.id,
			name: file.name,
			mimeType: file.mimeType,
			size: Number(file.size) || 0,
			modifiedTime: file.modifiedTime ?? "",
			parentId: file.parentId ?? "",
			openedAt: Date.now(),
		};
		await setCached(key, [entry, ...list.filter(f => f.id !== file.id)].slice(0, OPENED_MAX));
		openedListeners.forEach(l => l());
	} catch {
		// no storage: Recent shows the service's list only
	}
}

export function useOpenedFiles(): OpenedFile[] {
	const { providerId, accountId } = useAccount();
	const [opened, setOpened] = useState<OpenedFile[]>([]);
	useEffect(() => {
		const key = openedKey(providerId, accountId);
		if (!key) return;
		let live = true;
		const read = () =>
			load(key)
				.then(stored => live && setOpened(stored.has && Array.isArray(stored.data) ? (stored.data as OpenedFile[]) : []))
				.catch(() => undefined);
		void read();
		openedListeners.add(read);
		return () => {
			live = false;
			openedListeners.delete(read);
		};
	}, [providerId, accountId]);
	return opened;
}

/**
 * Recent: the files opened on this device and the service's recently modified files, merged, newest first (an open
 * counts from when it happened, a change from its modifiedTime).
 */
export function useRecentFiles() {
	const { clientPromise, providerId, accountId, ready } = useAccount();
	const opened = useOpenedFiles();
	const queryKey = ["files", providerId, accountId, "@recent"];
	usePersistedQuery(queryKey, { ns: "files:recent", parts: [providerId, accountId] }, ready);
	const query = useQuery({
		queryKey,
		queryFn: async ({ signal }) => {
			const api = await filesApi(clientPromise);
			const body = await json<{ items?: File[] }>(await api.recent.$get({ query: { limit: "100" } }, { init: { signal } }), "Recent");
			return body.items ?? [];
		},
		enabled: ready,
		retry: noRetryOnMissing,
		staleTime: 30_000,
	});
	const files = mergeRecent(opened, query.data ?? []);
	return { ...query, files, supported: !(query.error instanceof NotSupported) };
}

// ---------------------------------------------------------------- Photos & videos

const GALLERY_MAX = 2000;

/** Every image and video of the account (up to 2,000), newest first, for the gallery. */
export function useGallery() {
	const { clientPromise, providerId, accountId, ready } = useAccount();
	const queryKey = ["files", providerId, accountId, "@gallery"];
	usePersistedQuery(queryKey, { ns: "files:gallery", parts: [providerId, accountId] }, ready);
	return useQuery({
		queryKey,
		queryFn: async ({ signal }) => {
			const [images, videos] = await Promise.all(
				(["image", "video"] as const).map(type => searchAll(clientPromise, { q: "", type }, GALLERY_MAX, signal))
			);
			const time = (f: File) => Date.parse(f.modifiedTime ?? f.createdTime ?? "") || 0;
			return [...images.items, ...videos.items].sort((a, b) => time(b) - time(a)).slice(0, GALLERY_MAX);
		},
		enabled: ready,
		retry: noRetryOnMissing,
		staleTime: 60_000,
	});
}

// ---------------------------------------------------------------- Shared by me

const SHARED_BY_ME_PAGES = 20;

/**
 * The items of this account the caller shared (a public link or people), newest share first, from
 * GET /api/files/shared-by-me (up to 20 pages of 100). Each carries `sharing`; an item deleted since may still be listed
 * until its shares go: opening it says it is gone.
 */
export function useSharedByMe() {
	const { clientPromise, providerId, accountId, ready } = useAccount();
	const queryKey = ["files", providerId, accountId, "@shared-by-me"];
	usePersistedQuery(queryKey, { ns: "files:shared-by-me", parts: [providerId, accountId] }, ready);
	const query = useQuery({
		queryKey,
		queryFn: async ({ signal }) => {
			const api = await filesApi(clientPromise);
			const items: File[] = [];
			const seen = new Set<string>();
			let pageToken: string | undefined;
			for (let page = 0; page < SHARED_BY_ME_PAGES; page++) {
				const body = await json<{ items?: File[]; nextPageToken?: string | null }>(
					await api["shared-by-me"].$get({ query: { pageSize: "100", ...(pageToken ? { pageToken } : {}) } }, { init: { signal } }),
					"Shared by me"
				);
				for (const item of body.items ?? []) {
					if (!item?.id || seen.has(item.id)) continue;
					seen.add(item.id);
					items.push(item);
				}
				if (!body.nextPageToken || body.nextPageToken === pageToken) break;
				pageToken = body.nextPageToken;
			}
			return items;
		},
		enabled: ready,
		retry: noRetryOnMissing,
		staleTime: 30_000,
	});
	return { ...query, supported: !(query.error instanceof NotSupported) };
}
