import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAccountProvider } from "../_components/providers/account-provider";
import { filesApi } from "../_lib/drive-walk";
import { fileGroupOf } from "../_lib/file-types";
import type { DriveInfo, File } from "../_packages/shared";
import { THUMBNAIL_READY_EVENT } from "@/lib/upload/queue/thumbnail-maker";
import { filesCacheScope } from "../_lib/session";

// Thumbnails for the grid and the gallery, from GET /api/files/thumbnail?fileId=&size=&as=url ({ url }: a presigned GET
// on S3, a short-lived stream URL on Telegram and Google Drive). The bytes are held in memory for this tab only (an
// object URL per thumbnail), the URL never; nothing is kept on the device. Asked only when the item scrolls into view,
// four at a time. No thumbnail (404, an older service, a failed image): the file-type icon stays, and the file isn't
// asked again in this tab, until the upload queue says it made one (S3).
// A Telegram account without MTProto (Bot API only) has none at all: nothing is asked there.

const THUMB_GROUPS = new Set(["image", "video", "pdf", "document", "presentation", "spreadsheet"]);
const MAX_PARALLEL = 4;

/** Object URLs of thumbnails loaded in this tab, and the files known to have none. */
const loaded = new Map<string, string>();
const missing = new Set<string>();
const MAX_LOADED = 600;

let running = 0;
const waiting: (() => void)[] = [];
async function limited<T>(job: () => Promise<T>): Promise<T> {
	if (running >= MAX_PARALLEL) await new Promise<void>(resolve => waiting.push(resolve));
	running++;
	try {
		return await job();
	} finally {
		running--;
		waiting.shift()?.();
	}
}

function remember(key: string, blob: Blob): string {
	const url = URL.createObjectURL(blob);
	loaded.set(key, url);
	if (loaded.size > MAX_LOADED) {
		const [oldest, oldUrl] = loaded.entries().next().value as [string, string];
		loaded.delete(oldest);
		URL.revokeObjectURL(oldUrl);
	}
	return url;
}

export function wantsThumbnail(file: Pick<File, "name" | "mimeType" | "type">): boolean {
	return THUMB_GROUPS.has(fileGroupOf(file));
}

/** A Telegram account on the Bot API only (its drive info says so): Telegram's thumbnails need MTProto. */
export function noThumbnailsHere(providerId: string | null, info: DriveInfo | undefined): boolean {
	return providerId === "telegram" && (info?.providerMetadata as { mtproto?: unknown } | undefined)?.mtproto === false;
}

/**
 * Whose thumbnails the in-memory maps hold: the account and organization (session.ts) and the storage account, since
 * file ids are only unique within one. Empty until all are known.
 */
function thumbScope(providerId: string | null | undefined, accountId: string | null | undefined): string {
	const scope = filesCacheScope();
	if (!scope || !providerId || !accountId) return "";
	return `${scope.email.toLowerCase()}:${scope.orgId}:${providerId}:${accountId}`;
}

/** Forgets that this file had no thumbnail (one was just made). */
function forgetMissing(scope: string | null, fileId: string) {
	const mark = `:${fileId}|`;
	for (const key of [...missing]) if (key.startsWith(`${scope}|thumb@`) && key.includes(mark)) missing.delete(key);
}

/**
 * The thumbnail of `file` as an image URL (an object URL of its bytes, or the short-lived URL itself when its
 * bytes can't be read here), or null. `visible`: only then is it asked for.
 */
export function useThumbnail(file: File, size: number, visible: boolean): string | null {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	const scope = thumbScope(providerId, accountId);
	const thumbId = `thumb@${size}:${file.id}`;
	const key = `${scope}|${thumbId}|${file.modifiedTime ?? ""}`;
	const [fetched, setFetched] = useState<{ key: string; url: string } | null>(null);
	const [generation, setGeneration] = useState(0);
	const queryClient = useQueryClient();
	const off = noThumbnailsHere(providerId, queryClient.getQueryData<DriveInfo>(["driveInfo", providerId, accountId]));

	// A thumbnail made by the upload queue after this file was found without one: ask again.
	useEffect(() => {
		const onReady = (e: Event) => {
			const d = (e as CustomEvent<{ providerId: string; accountId: string; fileId: string }>).detail;
			if (d?.providerId !== providerId || d?.accountId !== accountId || d?.fileId !== file.id) return;
			forgetMissing(scope, file.id);
			setGeneration(g => g + 1);
		};
		window.addEventListener(THUMBNAIL_READY_EVENT, onReady);
		return () => window.removeEventListener(THUMBNAIL_READY_EVENT, onReady);
	}, [providerId, accountId, file.id, scope]);

	useEffect(() => {
		if (!visible || off || !providerId || !accountId || !wantsThumbnail(file) || missing.has(key)) return;
		if (loaded.has(key)) return;
		let live = true;
		const controller = new AbortController();
		void limited(async () => {
			if (!live) return null;
			const api = await filesApi(clientPromise);
			if (!api.thumbnail?.$get) return null;
			const res: Response = await api.thumbnail.$get(
				{ query: { fileId: file.id, size: String(size), as: "url" } },
				{ init: { signal: controller.signal } }
			);
			if (!res.ok) {
				missing.add(key);
				return null;
			}
			const type = res.headers.get("content-type") ?? "";
			let blob: Blob | null = null;
			let direct: string | null = null;
			if (type.startsWith("image/")) {
				blob = await res.blob(); // the image itself (a service that ignores as=url)
			} else {
				const body = (await res.json().catch(() => null)) as { url?: string } | null;
				if (!body?.url) {
					missing.add(key);
					return null;
				}
				direct = body.url;
				const image = await fetch(body.url, { credentials: "omit", signal: controller.signal }).catch(() => null);
				if (image?.status === 404) {
					missing.add(key);
					return null;
				}
				if (image?.ok && (image.headers.get("content-type") ?? "").startsWith("image/")) blob = await image.blob();
			}
			if (blob) return remember(key, blob);
			// The bytes couldn't be read here (the storage's CORS): the image element loads the URL itself, this once.
			return direct;
		})
			.then(next => live && next && setFetched({ key, url: next }))
			.catch(() => undefined);
		return () => {
			live = false;
			controller.abort();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the file's id, version and size
	}, [visible, off, key, providerId, accountId, clientPromise, generation]);

	return loaded.get(key) ?? (fetched?.key === key ? fetched.url : null);
}

/** An image that failed to load: no thumbnail for this file in this tab. */
export function markThumbnailMissing(file: File, size: number, providerId: string | null, accountId: string | null) {
	missing.add(`${thumbScope(providerId, accountId)}|thumb@${size}:${file.id}|${file.modifiedTime ?? ""}`);
}
