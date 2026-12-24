import Dexie, { type Table } from "dexie";
import { useEffect } from "react";
import { hashKey, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useAppSelector } from "@/store/hooks";
import { stripExpiringLinks } from "./files-cache-sanitize";

// Last known answers of the files app's reads (folder lists, quota, pins, tags, breadcrumbs, shared with me), in
// IndexedDB, so a screen opens instantly from the stored copy while the fresh answer loads. One database per signed-in
// AirSend account ("airsend-files-lists:<email>"), so another account on this browser never sees it; the security wipe
// deletes every "airsend-files-" database. Best effort: any IndexedDB failure (private mode, blocked storage) just means
// no cache. Download/preview links and share links are never stored (see files-cache-sanitize.ts).

const MAX_ROWS = 300;
const LEGACY_DB = "airsend-files-lists";
const DB_PREFIX = "airsend-files-lists:";

interface CachedRow {
	key: string;
	data: unknown;
	at: number;
}

class FilesCacheDB extends Dexie {
	lists!: Table<CachedRow, string>;
	constructor(name: string) {
		super(name);
		this.version(1).stores({ lists: "key, at" });
	}
}

const dbs = new Map<string, FilesCacheDB>();
let legacyDropped = false;

function open(account: string): FilesCacheDB | null {
	if (typeof indexedDB === "undefined" || !account) return null;
	if (!legacyDropped) {
		// The old cache was shared by every account on the browser: drop it once.
		legacyDropped = true;
		void Dexie.delete(LEGACY_DB).catch(() => undefined);
	}
	let db = dbs.get(account);
	if (!db) {
		db = new FilesCacheDB(`${DB_PREFIX}${account}`);
		dbs.set(account, db);
	}
	return db;
}

export const accountKey = (email: string | null | undefined) => (email ?? "").trim().toLowerCase();

export async function readCached<T>(account: string, key: string): Promise<{ data: T; at: number } | null> {
	try {
		const row = await open(account)?.lists.get(key);
		return row ? { data: row.data as T, at: row.at } : null;
	} catch {
		return null;
	}
}

export async function writeCached(account: string, key: string, data: unknown): Promise<void> {
	try {
		const db = open(account);
		if (!db) return;
		await db.lists.put({ key, data: stripExpiringLinks(data), at: Date.now() });
		const extra = (await db.lists.count()) - MAX_ROWS;
		if (extra > 0) await db.lists.orderBy("at").limit(extra).delete();
	} catch {
		return;
	}
}

/** Forget this account's cached files data. */
export async function clearCachedLists(account: string): Promise<void> {
	try {
		await open(account)?.lists.clear();
	} catch {
		return;
	}
}

/**
 * Keeps one query in IndexedDB: shows the stored copy while the query has no data (kept stale, so the query still
 * fetches), and stores every new answer, fetched or set by a mutation. Server truth wins: a fetch that finishes
 * before the stored copy is read is never overwritten.
 */
export function usePersistedQuery(queryKey: QueryKey, enabled = true): void {
	const queryClient = useQueryClient();
	const account = accountKey(useAppSelector(s => s.accounts?.currAccount?.email));
	const hash = hashKey(queryKey);

	useEffect(() => {
		if (!enabled || !account) return;
		let live = true;
		let seeded: unknown;

		void readCached(account, hash).then(cached => {
			if (!live || !cached || queryClient.getQueryData(queryKey) !== undefined) return;
			seeded = cached.data;
			queryClient.setQueryData(queryKey, cached.data, { updatedAt: cached.at });
		});

		const unsubscribe = queryClient.getQueryCache().subscribe(event => {
			if (event.type !== "updated" || event.query.queryHash !== hash || event.action.type !== "success") return;
			const data = event.query.state.data;
			if (data === undefined || data === seeded) return;
			void writeCached(account, hash, data);
		});

		return () => {
			live = false;
			unsubscribe();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps -- `hash` stands for `queryKey`
	}, [account, hash, enabled, queryClient]);
}
