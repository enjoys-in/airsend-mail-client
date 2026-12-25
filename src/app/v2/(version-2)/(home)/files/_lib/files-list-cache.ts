import { useEffect } from "react";
import { hashKey, useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { configureNamespace, load, peek, removeCached, setCached, subscribe } from "@/lib/cache";
import { filesCacheScope, filesScopeVerified, onFilesScopeChange, sameScope } from "./session";
import { stripExpiringLinks } from "./files-cache-sanitize";
import { filesCacheKey, filesCachePrefix, FILES_ACCOUNT_NAMESPACES, type FilesCacheNamespace } from "./files-cache-keys";

// Last known answers of the files app's reads (folder lists, quota, pins, tags, breadcrumbs, storage accounts, shared with
// me), kept in the shared API cache (lib/cache, IndexedDB `airsend-api-cache`) so a screen opens at once from the stored
// copy while React Query fetches the fresh answer. Keys are `<email>::files:<kind>::<org>/<provider>/<account>/...`, from
// the files scope (session.ts): the identity stored on this device at start, then the files backend's live answer, so
// accounts, organizations and storages never mix. Stored copies are read at once; answers are written only once the live
// answer has confirmed the scope (earlier ones wait, and are dropped if it turns out to be another account). Only metadata
// is kept: names, ids, sizes, dates, types, sharing flags. Download/preview links and share links are never stored
// (files-cache-sanitize.ts); share-link lists are not cached at all. "Clear data on this device" empties the shared
// cache, and with it this one.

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

/** Tests: what usePersistedQuery registers for a query. */
export function registerPersistTarget(queryKey: QueryKey, target: PersistTarget): void {
	targets.set(hashKey(queryKey), target);
}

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
/** Answers that came in before the live session confirmed the scope, by stored key: written once it does. */
const pending = new Map<string, unknown>();
/** What this tab last wrote to each stored key (memory and IndexedDB keep this very object). */
const ownWrites = new Map<string, unknown>();

function store(key: string, data: unknown) {
	const safe = stripExpiringLinks(data);
	ownWrites.set(key, safe);
	// A value that still looks unsafe is refused by the shared cache (it throws in development): it just isn't stored.
	void setCached(key, safe).catch(() => undefined);
}

onFilesScopeChange((prev, next, verified) => {
	// Another account or organization (or none): answers held for the old scope are not its data.
	if (!sameScope(prev, next) || !next) {
		pending.clear();
		return;
	}
	if (!verified) return;
	const held = [...pending];
	pending.clear();
	for (const [key, data] of held) store(key, data);
});

function storedKey(target: PersistTarget): string | null {
	const scope = filesCacheScope();
	return scope ? filesCacheKey(scope, target.ns, target.parts ?? []) : null;
}

/** Stores every answer of a registered query: fetched, set by a mutation (optimistic update) or rolled back. */
export function attachWriter(queryClient: QueryClient) {
	if (attached.has(queryClient)) return;
	attached.add(queryClient);
	queryClient.getQueryCache().subscribe(event => {
		if (event.type !== "updated" || event.action.type !== "success") return;
		const target = targets.get(event.query.queryHash);
		if (!target) return;
		// A query dropped from the client (another account's) may still finish: its answer is not this scope's.
		if (queryClient.getQueryCache().get(event.query.queryHash) !== event.query) return;
		const key = storedKey(target);
		const data = event.query.state.data;
		if (!key || data === undefined) return;
		if (event.action.manual && lastStored.get(key) === data) return;
		lastStored.set(key, data);
		if (filesScopeVerified()) store(key, data);
		else pending.set(key, data);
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
 * Keeps one query in the local cache, as a live query on it: shows the stored copy while the query has no data (React
 * Query still fetches, as the query had nothing when it mounted), stores every new answer, fetched or set by a mutation,
 * and takes in what another tab stores for the same key. Server truth wins: a fetch that finishes before the stored copy
 * is read is never overwritten. Without a files scope (see filesCacheScope) nothing is read or stored.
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

		// Another tab stored a newer answer for this key (the shared cache relays it): show it here too.
		const unsubscribe = subscribe(key, () => {
			const snap = peek(key);
			if (!live || !snap.has || snap.data === undefined) return;
			if (snap.data === lastStored.get(key) || snap.data === ownWrites.get(key)) return;
			// Only a newer value: the stored copy being read (or an older one) never replaces what is shown.
			const shown = queryClient.getQueryState(queryKey);
			if (shown?.data !== undefined && snap.updatedAt <= shown.dataUpdatedAt) return;
			lastStored.set(key, snap.data);
			queryClient.setQueryData(queryKey, snap.data, { updatedAt: snap.checkedAt || snap.updatedAt || Date.now() });
		});

		return () => {
			live = false;
			unsubscribe();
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
