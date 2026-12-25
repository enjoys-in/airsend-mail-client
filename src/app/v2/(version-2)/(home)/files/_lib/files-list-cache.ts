import { useEffect } from "react";
import { hashKey, useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { configureNamespace, load, removeCached, setCached } from "@/lib/cache";
import { filesCacheScope } from "./session";
import { stripExpiringLinks } from "./files-cache-sanitize";
import { filesCacheKey, filesCachePrefix, FILES_ACCOUNT_NAMESPACES, type FilesCacheNamespace } from "./files-cache-keys";

// Last known answers of the files app's reads (folder lists, quota, pins, tags, breadcrumbs, storage accounts, shared with
// me), kept in the shared API cache (lib/cache, IndexedDB `airsend-api-cache`) so a screen opens at once from the stored
// copy while React Query fetches the fresh answer. Keys are `<email>::files:<kind>::<org>/<provider>/<account>/...`, built
// from the files backend's live session answer (session.ts), so accounts, organizations and storages never mix. "Clear data
// on this device" empties the shared cache, and with it this one. Download/preview links and share links are never stored
// (files-cache-sanitize.ts); share-link lists are not cached at all.

// Least recently used entries go first once a kind is over its cap (all accounts on this browser together).
configureNamespace("files:list", { maxEntries: 300, maxBytes: 8 * 1024 * 1024 });
configureNamespace("files:breadcrumbs", { maxEntries: 300, maxBytes: 1024 * 1024 });
configureNamespace("files:drive-info", { maxEntries: 50, maxBytes: 256 * 1024 });
configureNamespace("files:pinned", { maxEntries: 50, maxBytes: 1024 * 1024 });
configureNamespace("files:tags", { maxEntries: 50, maxBytes: 1024 * 1024 });
configureNamespace("files:accounts", { maxEntries: 20, maxBytes: 256 * 1024 });
configureNamespace("files:shared-with-me", { maxEntries: 20, maxBytes: 1024 * 1024 });
configureNamespace("files:providers", { maxEntries: 10, maxBytes: 16 * 1024 });
configureNamespace("files:trash", { maxEntries: 50, maxBytes: 1024 * 1024 });
configureNamespace("files:recent", { maxEntries: 50, maxBytes: 1024 * 1024 });
configureNamespace("files:opened", { maxEntries: 50, maxBytes: 512 * 1024 });
configureNamespace("files:gallery", { maxEntries: 20, maxBytes: 2 * 1024 * 1024 });
configureNamespace("files:shared-by-me", { maxEntries: 20, maxBytes: 1024 * 1024 });
configureNamespace("files:starred", { maxEntries: 50, maxBytes: 512 * 1024 });

export interface PersistTarget {
	ns: FilesCacheNamespace;
	/** What the answer depends on besides the account and organization: provider, storage account, folder... */
	parts?: readonly (string | null | undefined)[];
}

/** React Query key hash → where its answer is stored. Kept after unmount, so a mutation of a hidden list is stored too. */
const targets = new Map<string, PersistTarget>();
/** The value last read from or written to each stored key: putting it back into the query is not a new answer. */
const lastStored = new Map<string, unknown>();
const attached = new WeakSet<QueryClient>();

function storedKey(target: PersistTarget): string | null {
	const scope = filesCacheScope();
	return scope ? filesCacheKey(scope, target.ns, target.parts ?? []) : null;
}

/** Stores every answer of a registered query: fetched, set by a mutation (optimistic update) or rolled back. */
function attachWriter(queryClient: QueryClient) {
	if (attached.has(queryClient)) return;
	attached.add(queryClient);
	queryClient.getQueryCache().subscribe(event => {
		if (event.type !== "updated" || event.action.type !== "success") return;
		const target = targets.get(event.query.queryHash);
		if (!target) return;
		const key = storedKey(target);
		const data = event.query.state.data;
		if (!key || data === undefined) return;
		if (event.action.manual && lastStored.get(key) === data) return;
		lastStored.set(key, data);
		// A value that still looks unsafe is refused by the shared cache (it throws in development): it just isn't stored.
		void setCached(key, stripExpiringLinks(data)).catch(() => undefined);
	});
	dropLegacyDatabases();
}

let legacyDropped = false;

/** The files cache used to have its own databases (`airsend-files-lists`, `airsend-files-lists:<email>`): delete them once. */
function dropLegacyDatabases() {
	if (legacyDropped || typeof indexedDB === "undefined") return;
	legacyDropped = true;
	const drop = (name: string) => {
		try {
			indexedDB.deleteDatabase(name);
		} catch {
			// blocked storage: nothing to drop
		}
	};
	drop("airsend-files-lists");
	const scope = filesCacheScope();
	if (scope) drop(`airsend-files-lists:${scope.email.toLowerCase()}`);
	if (typeof indexedDB.databases !== "function") return;
	indexedDB
		.databases()
		.then(list => list.forEach(db => db.name?.startsWith("airsend-files-lists") && drop(db.name)))
		.catch(() => undefined);
}

/**
 * Keeps one query in the local cache: shows the stored copy while the query has no data (React Query still fetches, as the
 * query had nothing when it mounted), and stores every new answer, fetched or set by a mutation. Server truth wins: a
 * fetch that finishes before the stored copy is read is never overwritten. Nothing is read or stored until the files
 * backend has confirmed the session (see filesCacheScope).
 */
export function usePersistedQuery(queryKey: QueryKey, target: PersistTarget, enabled = true): void {
	const queryClient = useQueryClient();
	const hash = hashKey(queryKey);
	const parts = target.parts ?? [];
	const partsHash = JSON.stringify(parts);

	useEffect(() => {
		if (!enabled) return;
		const current: PersistTarget = { ns: target.ns, parts };
		const key = storedKey(current);
		if (!key) return;
		targets.set(hash, current);
		attachWriter(queryClient);

		let live = true;
		load(key)
			.then(stored => {
				if (!live || !stored.has || stored.data === undefined) return;
				if (queryClient.getQueryData(queryKey) !== undefined) return;
				lastStored.set(key, stored.data);
				queryClient.setQueryData(queryKey, stored.data, { updatedAt: stored.checkedAt || stored.updatedAt || 1 });
			})
			.catch(() => undefined);

		return () => {
			live = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps -- `hash` stands for `queryKey`, `partsHash` for `parts`
	}, [hash, partsHash, target.ns, enabled, queryClient]);
}

/** Forget a removed storage account's stored folders, quota, pins, tags and breadcrumbs. */
export async function forgetStorageAccount(providerId: string, accountId: string): Promise<void> {
	const scope = filesCacheScope();
	if (!scope) return;
	await Promise.all(
		FILES_ACCOUNT_NAMESPACES.map(ns =>
			removeCached(filesCachePrefix(scope, ns, [providerId, accountId])).catch(() => undefined)
		)
	);
}
