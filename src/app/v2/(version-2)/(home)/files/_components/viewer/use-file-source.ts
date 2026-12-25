import { useEffect, useState } from "react";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { filesBlobScope } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { filesApi } from "@/app/v2/(version-2)/(home)/files/_lib/drive-walk";
import { extensionOf, fileGroupOf, type FileGroup } from "@/app/v2/(version-2)/(home)/files/_lib/file-types";
import { getCachedBlob, putCachedBlob } from "@/lib/blob-cache";
import type { File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";

// What the viewer shows for a file, and from where:
// - this device's copy (blob cache) when it has one;
// - images, video, audio and PDFs: the link from GET /api/files/download?as=url&inline=1, S3's presigned URL or the
//   service's short-lived stream URL (Range, so a video plays without downloading it whole). Used at once, never kept.
//   An older service has no stream URL for Telegram / Google Drive: files up to 50 MB are fetched whole instead.
// - text and code up to 2 MB: the bytes, shown as text.
// - anything else: nothing to show here (the viewer offers Download).

export const TEXT_PREVIEW_LIMIT = 2 * 1024 * 1024;
const WHOLE_FILE_LIMIT = 50 * 1024 * 1024;
const SMALL_FILE_LIMIT = 10 * 1024 * 1024;

const TEXT_EXTS = new Set(
	"txt md markdown csv tsv log json jsonc yaml yml toml ini conf cfg env xml html htm css scss less js jsx mjs cjs ts tsx py rb go rs java kt kts swift c h cc cpp hpp cs php sh bash zsh ps1 bat sql graphql gql vue svelte dart lua r pl dockerfile makefile gitignore editorconfig".split(
		" "
	)
);

export type ViewKind = "image" | "video" | "audio" | "pdf" | "text" | "google" | "none";

export function viewKindOf(file: File): ViewKind {
	const mime = file.mimeType ?? "";
	if (mime.startsWith("application/vnd.google-apps.")) return "google";
	const group: FileGroup = fileGroupOf(file);
	if (group === "image") return "image";
	if (group === "video") return "video";
	if (group === "audio") return "audio";
	if (group === "pdf") return "pdf";
	const ext = extensionOf(file.name);
	const lowerName = file.name.toLowerCase();
	if (mime.startsWith("text/") || mime === "application/json" || mime === "application/xml" || TEXT_EXTS.has(ext) || TEXT_EXTS.has(lowerName))
		return "text";
	return "none";
}

export type Source =
	| { state: "loading" }
	| { state: "url"; url: string }
	| { state: "text"; text: string; truncated: boolean }
	| { state: "none"; reason: "unsupported" | "too-large" | "google" }
	| { state: "error"; message: string };

interface InlineAnswer {
	url?: string | null;
	direct?: boolean;
	inline?: boolean;
}

/** The viewer's source for `file`. `attempt`: bump it to ask for a new link (a stream URL that expired). */
export function useFileSource(file: File | null, attempt: number): Source {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	const [result, setResult] = useState<{ key: string; source: Source } | null>(null);
	const key = file ? `${file.id}:${file.modifiedTime ?? ""}:${attempt}` : "";

	useEffect(() => {
		if (!file) return;
		const kind = viewKindOf(file);
		if (kind === "google" || kind === "none") return;
		let live = true;
		const controller = new AbortController();
		const { signal } = controller;
		const objectUrls: string[] = [];
		const done = (source: Source) => live && setResult({ key, source });
		const asUrl = (blob: Blob) => {
			const url = URL.createObjectURL(blob);
			objectUrls.push(url);
			return url;
		};
		const scope = filesBlobScope(providerId, accountId);
		const version = file.modifiedTime ? `${file.modifiedTime}:${file.size ?? ""}` : undefined;
		const size = Number(file.size) || 0;

		const fromBlob = async (blob: Blob): Promise<Source> => {
			if (kind !== "text") return { state: "url", url: asUrl(blob) };
			const truncated = blob.size > TEXT_PREVIEW_LIMIT;
			return { state: "text", text: await blob.slice(0, TEXT_PREVIEW_LIMIT).text(), truncated };
		};

		void (async () => {
			// 1. This device's copy.
			const local = scope ? await getCachedBlob(scope, file.id, version) : null;
			if (local) return done(await fromBlob(local.blob));

			const api = await filesApi(clientPromise);
			const download = (query: Record<string, string>) =>
				api.download.$get({ query: { fileId: file.id, ...query } }, { init: { signal } }) as Promise<Response>;
			const keep = (blob: Blob) => scope && void putCachedBlob(scope, file.id, blob, { name: file.name, version });

			// 2. A link the media element / frame loads itself.
			if (kind !== "text" || size > TEXT_PREVIEW_LIMIT) {
				const res = await download({ as: "url", inline: "1" });
				if (res.ok && /application\/json/i.test(res.headers.get("content-type") ?? "") && !res.headers.get("content-disposition")) {
					const answer = (await res.json().catch(() => null)) as InlineAnswer | null;
					// A stream URL, or S3's link (inline on a newer service; an older one's attachment link still plays media).
					const usable = answer?.url && (answer.inline || (answer.direct && kind !== "pdf"));
					if (usable && kind !== "text") {
						// A small image or PDF is kept on this device (blob cache), so it opens at once next time.
						if ((kind === "image" || kind === "pdf") && size > 0 && size <= SMALL_FILE_LIMIT) {
							const bytes = await fetch(answer!.url!, { signal, credentials: "omit" }).catch(() => null);
							if (bytes?.ok) {
								const blob = await bytes.blob();
								keep(blob);
								return done({ state: "url", url: asUrl(blob) });
							}
						}
						return done({ state: "url", url: answer!.url! });
					}
					if (answer?.url && kind === "text") {
						const text = await fetch(answer.url, {
							signal,
							credentials: "omit",
							headers: { Range: `bytes=0-${TEXT_PREVIEW_LIMIT - 1}` },
						});
						if (text.ok) return done({ state: "text", text: await text.text(), truncated: size > TEXT_PREVIEW_LIMIT });
					}
				} else if (res.ok) {
					// An older service sent the file itself.
					const blob = await res.blob();
					keep(blob);
					return done(await fromBlob(blob));
				}
			}

			// 3. The whole file (small enough), as a download does.
			if (size > WHOLE_FILE_LIMIT) return done({ state: "none", reason: "too-large" });
			const first = await download({ as: "url" });
			let res = first;
			if (first.ok && /application\/json/i.test(first.headers.get("content-type") ?? "") && !first.headers.get("content-disposition")) {
				const answer = (await first.json().catch(() => null)) as InlineAnswer | null;
				res = answer?.direct && answer.url ? await fetch(answer.url, { signal, credentials: "omit" }) : await download({});
			}
			if (!res.ok) return done({ state: "error", message: `The file couldn't be loaded (${res.status})` });
			const blob = await res.blob();
			keep(blob);
			done(await fromBlob(blob));
		})().catch(error => {
			if (signal.aborted) return;
			done({ state: "error", message: error instanceof Error ? error.message : "The file couldn't be loaded" });
		});

		return () => {
			live = false;
			controller.abort();
			objectUrls.forEach(u => URL.revokeObjectURL(u));
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the file and the attempt
	}, [key, clientPromise, providerId, accountId]);

	if (!file) return { state: "loading" };
	const kind = viewKindOf(file);
	if (kind === "google") return { state: "none", reason: "google" };
	if (kind === "none") return { state: "none", reason: "unsupported" };
	return result?.key === key ? result.source : { state: "loading" };
}
