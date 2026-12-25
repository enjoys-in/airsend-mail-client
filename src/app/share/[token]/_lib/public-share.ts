import env from "@/app/v2/(version-2)/(home)/files/_packages/env/client";

// The files service's public share API (no AirSend sign-in): /api/public/shares/:token. A password-protected link is
// unlocked with POST /unlock; its access token is sent as X-Share-Access (or ?access= on media and image URLs) and
// lives only in memory, as does the password. Nothing of a share is stored on the device.

export interface PublicItem {
	id: string;
	name: string;
	type: "file" | "folder";
	mimeType: string | null;
	size: number;
	modifiedTime?: string | null;
	parentId?: string | null;
}

export type ShareMeta =
	| { locked: true; passwordRequired: true; expiresAt: string | null }
	| {
			locked: false;
			name: string;
			size: number;
			mimeType: string | null;
			type: "file" | "folder";
			folderId?: string;
			expiresAt: string | null;
			passwordRequired: boolean;
	  };

export class ShareGone extends Error {
	constructor() {
		super("This link doesn't work any more. It may have expired or been turned off.");
		this.name = "ShareGone";
	}
}

export class SharePasswordError extends Error {
	constructor(
		message: string,
		readonly code: "invalid_password" | "too_many_attempts" | "password_required"
	) {
		super(message);
		this.name = "SharePasswordError";
	}
}

export function shareBase(token: string): string {
	return `${env.VITE_BACKEND_URL}/api/public/shares/${encodeURIComponent(token)}`;
}

/** A URL a media element / image / link can load (the access token in the query when there is one). */
export function shareUrl(token: string, path: string, query: Record<string, string | undefined>, access: string | null): string {
	const params = new URLSearchParams();
	for (const [k, v] of Object.entries(query)) if (v !== undefined) params.set(k, v);
	if (access) params.set("access", access);
	const qs = params.toString();
	return `${shareBase(token)}${path}${qs ? `?${qs}` : ""}`;
}

export async function shareFetch(token: string, path: string, access: string | null, init: RequestInit = {}): Promise<Response> {
	const res = await fetch(`${shareBase(token)}${path}`, {
		...init,
		credentials: "include",
		headers: { ...(init.headers as Record<string, string> | undefined), ...(access ? { "X-Share-Access": access } : {}) },
	});
	if (res.status === 404 || res.status === 410) throw new ShareGone();
	if (res.status === 401) throw new SharePasswordError("Enter the password to open this link.", "password_required");
	return res;
}

export async function readShare(token: string, access: string | null): Promise<ShareMeta> {
	const res = await shareFetch(token, "", access);
	if (!res.ok) throw new Error(`The link couldn't be opened (${res.status})`);
	return (await res.json()) as ShareMeta;
}

export async function unlockShare(token: string, password: string): Promise<string> {
	const res = await fetch(`${shareBase(token)}/unlock`, {
		method: "POST",
		credentials: "include",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ password }),
	});
	if (res.status === 404) throw new ShareGone();
	if (res.status === 401) throw new SharePasswordError("That password isn't right.", "invalid_password");
	if (res.status === 429) {
		const wait = Number(res.headers.get("Retry-After"));
		throw new SharePasswordError(
			`Too many tries. Wait ${Number.isFinite(wait) && wait > 0 ? `${Math.ceil(wait / 60)} min` : "a while"} and try again.`,
			"too_many_attempts"
		);
	}
	if (!res.ok) throw new Error(`The link couldn't be unlocked (${res.status})`);
	const body = (await res.json()) as { accessToken?: string };
	if (!body.accessToken) throw new Error("The link couldn't be unlocked");
	return body.accessToken;
}

export interface FolderPage {
	folder: PublicItem;
	items: PublicItem[];
	nextPageToken: string | null;
}

/** One folder of a shared folder, every page. */
export async function listSharedFolder(token: string, folderId: string | undefined, access: string | null): Promise<FolderPage> {
	let pageToken: string | null = null;
	let first: FolderPage | null = null;
	const items: PublicItem[] = [];
	for (let page = 0; page < 100; page++) {
		const qs = new URLSearchParams();
		if (folderId) qs.set("folderId", folderId);
		if (pageToken) qs.set("pageToken", pageToken);
		const res = await shareFetch(token, `/items${qs.toString() ? `?${qs}` : ""}`, access);
		if (!res.ok) throw new Error(`The folder couldn't be listed (${res.status})`);
		const body = (await res.json()) as FolderPage;
		first ??= body;
		items.push(...(body.items ?? []));
		if (!body.nextPageToken || body.nextPageToken === pageToken) break;
		pageToken = body.nextPageToken;
	}
	return { folder: first!.folder, items, nextPageToken: null };
}

/** A shared folder's whole subtree for a ZIP (the same shape as /api/files/tree). */
export async function shareTree(
	token: string,
	folderId: string | undefined,
	access: string | null,
	signal: AbortSignal
): Promise<{ items: { path: string[]; item: PublicItem }[]; truncated: boolean }> {
	const items: { path: string[]; item: PublicItem }[] = [];
	let cursor: string | null = null;
	for (let page = 0; page < 200; page++) {
		const qs = new URLSearchParams({ limit: "1000" });
		if (folderId) qs.set("folderId", folderId);
		if (cursor) qs.set("cursor", cursor);
		const res = await shareFetch(token, `/tree?${qs}`, access, { signal });
		if (!res.ok) throw new Error(`The folder couldn't be listed (${res.status})`);
		const body = (await res.json()) as {
			entries?: { path: string; id: string; type?: string; size?: number; mimeType?: string; modifiedTime?: string }[];
			nextCursor?: string | null;
			truncated?: boolean;
		};
		for (const e of body.entries ?? []) {
			const path = e.path.split("/").filter(Boolean);
			if (!path.length) continue;
			const folder = e.type === "folder" || e.path.endsWith("/");
			items.push({
				path,
				item: {
					id: e.id,
					name: path[path.length - 1],
					type: folder ? "folder" : "file",
					mimeType: e.mimeType ?? null,
					size: Number(e.size ?? 0) || 0,
					modifiedTime: e.modifiedTime ?? null,
				},
			});
		}
		if (body.truncated) return { items, truncated: true };
		if (!body.nextCursor || body.nextCursor === cursor) return { items, truncated: false };
		cursor = body.nextCursor;
	}
	return { items, truncated: true };
}
