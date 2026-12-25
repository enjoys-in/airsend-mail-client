import { useCallback } from "react";
import { makeZip } from "client-zip";
import { toast } from "sonner";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { useDownloadContext } from "@/app/v2/(version-2)/(home)/files/_components/providers/download-provider";
import { filesBlobScope, saveBlobAs } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { filesApi, isFolderItem, listSubtree } from "@/app/v2/(version-2)/(home)/files/_lib/drive-walk";
import { nodesFromPaths, planZipEntries, zipFileName, zipTotals, type ZipNode } from "@/app/v2/(version-2)/(home)/files/_lib/zip/zip-plan";
import { drainZip, MEMORY_ZIP_LIMIT, openZipSink, ZipTooBig, type ZipSink } from "@/app/v2/(version-2)/(home)/files/_lib/zip/zip-sink";
import { formatFileSize, type File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { handleUnauthorizedError } from "@/app/v2/(version-2)/(home)/files/_utils/client";
import { getCachedBlob } from "@/lib/blob-cache";
import { readDirectAnswer } from "@/lib/upload/direct-download";

/**
 * "Download as ZIP" for folders and selections, made entirely in this browser (client-zip, stored, Zip64 when
 * needed). Each file comes the way a single download does: this device's copy (blob cache) when it has one, else
 * S3's presigned URL fetched straight from the bucket, else the files service's stream (Telegram, Google Drive). The
 * presigned URLs are used at once and never kept. The ZIP streams into the file the user picks (Chrome, Edge) or is
 * built in memory up to 2 GB. Progress and Cancel are in the Files download panel.
 */
export function useZipDownload() {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	const downloads = useDownloadContext();

	return useCallback(
		/** `where`: the open folder's name, for the name of a ZIP of several items. */
		async (items: File[], where: string) => {
			if (items.length === 0) return;
			const name = zipFileName(items, where);
			// First, straight from the click: the save dialog needs the user's gesture.
			const sink = await openZipSink(name);
			if (!sink) return; // the user closed the save dialog

			const id = `zip:${Date.now()}`;
			const controller = new AbortController();
			const { signal } = controller;
			downloads.startDownload(id, name, { onCancel: () => controller.abort() });
			let piping = false;

			try {
				const api = await filesApi(clientPromise);
				// The tree: folders listed with everything under them.
				let truncated = false;
				const roots: ZipNode<File | null>[] = [];
				for (const item of items) {
					if (!isFolderItem(item)) {
						roots.push({ name: item.name, folder: false, ref: item });
						continue;
					}
					downloads.updateProgress(id, 0, `Listing "${item.name}"…`);
					const subtree = await listSubtree(api, item.id, {
						signal,
						onCount: n => downloads.updateProgress(id, 0, `Listing "${item.name}": ${n.toLocaleString()} items…`),
					});
					truncated ||= subtree.truncated;
					const children = nodesFromPaths<File | null>(
						subtree.items.map(t => ({ path: t.path, folder: isFolderItem(t.file), ref: t.file })),
						null
					);
					roots.push({ name: item.name, folder: true, ref: item, children });
				}
				const entries = planZipEntries(roots);
				const totals = zipTotals(entries, f => Number(f?.size ?? 0));
				if (totals.files === 0 && entries.length === 0) throw new Error("Nothing to download");
				if (sink.kind === "memory" && totals.bytes > MEMORY_ZIP_LIMIT) throw new ZipTooBig();

				const blobScope = filesBlobScope(providerId, accountId);
				let written = 0;
				let done = 0;
				const skipped: string[] = [];
				let lastReport = 0;
				const report = (force = true) => {
					// At most a few times a second: one per chunk would re-render the panel thousands of times.
					const now = Date.now();
					if (!force && now - lastReport < 250) return;
					lastReport = now;
					downloads.updateProgress(
						id,
						Math.min(99, totals.bytes > 0 ? (written / totals.bytes) * 100 : (done / Math.max(1, totals.files)) * 100),
						`${done.toLocaleString()} of ${totals.files.toLocaleString()} files · ${formatFileSize(written)}`
					);
				};
				report();

				/** One file's bytes, counted as they go into the ZIP. */
				const count = (body: ReadableStream<Uint8Array>) =>
					body.pipeThrough(
						new TransformStream<Uint8Array, Uint8Array>({
							transform(chunk, ctrl) {
								written += chunk.byteLength;
								report(false);
								ctrl.enqueue(chunk);
							},
						}),
						{ signal }
					);

				const openFile = async (file: File): Promise<ReadableStream<Uint8Array> | null> => {
					const version = file.modifiedTime ? `${file.modifiedTime}:${file.size ?? ""}` : undefined;
					const local = blobScope ? await getCachedBlob(blobScope, file.id, version) : null;
					if (local) return local.blob.stream();
					const ask = (asUrl: boolean) =>
						handleUnauthorizedError(
							() => api.download.$get({ query: { fileId: file.id, ...(asUrl ? { as: "url" } : {}) } }, { init: { signal } }),
							"Failed to download file"
						) as Promise<Response>;
					const answer = await readDirectAnswer(await ask(true));
					let res: Response;
					if (answer.kind === "direct") {
						// Straight from the bucket; the URL is not kept anywhere.
						res = await fetch(answer.url, { signal, credentials: "omit", cache: "no-store" });
						if (!res.ok) throw new Error(`The storage answered ${res.status}`);
					} else {
						res = answer.kind === "bytes" ? answer.response : await ask(false);
					}
					return res.body ?? new Blob([]).stream(); // an empty file
				};

				async function* inputs() {
					for (const entry of entries) {
						signal.throwIfAborted();
						const lastModified = entry.ref?.modifiedTime ? new Date(entry.ref.modifiedTime) : new Date();
						if (entry.folder) {
							yield { name: entry.name, lastModified };
							continue;
						}
						const file = entry.ref!;
						let body: ReadableStream<Uint8Array> | null = null;
						// Google Docs, Sheets and Slides have no bytes of their own (they'd need an export).
						if (!file.mimeType?.startsWith("application/vnd.google-apps.")) {
							for (let attempt = 0; attempt < 2 && !body; attempt++) {
								try {
									body = await openFile(file);
								} catch (error) {
									if (signal.aborted) throw error;
									if (attempt === 1) console.error(`[files] ZIP: could not fetch ${entry.name}:`, error);
								}
							}
						}
						if (!body) {
							skipped.push(entry.name);
							done++;
							report();
							continue;
						}
						yield { name: entry.name, lastModified, input: count(body) };
						done++;
					}
					report();
				}

				piping = true;
				const blob = await drainZip(makeZip(inputs()), sink, signal);
				if (blob) saveBlobAs(blob, name);
				downloads.completeDownload(id);
				if (truncated) {
					toast.warning(`"${name}" is partial: the folder has more than 20,000 items or 32 levels of folders.`);
				}
				if (skipped.length > 0) {
					toast.warning(
						`${skipped.length === 1 ? "1 file was" : `${skipped.length} files were`} left out of "${name}": ${skipped.slice(0, 3).join(", ")}${skipped.length > 3 ? "…" : ""}`
					);
				} else if (!truncated) {
					toast.success(`${name} downloaded`);
				}
			} catch (error) {
				if (!piping) abortSink(sink);
				if (signal.aborted) {
					downloads.cancelDownload(id);
					toast.info(`"${name}" cancelled`);
					return;
				}
				console.error("[files] ZIP download failed:", error);
				const message = error instanceof Error ? error.message : "The ZIP could not be made";
				downloads.errorDownload(id, message);
				toast.error(message);
			}
		},
		[clientPromise, providerId, accountId, downloads]
	);
}

/** A save dialog's file that will get no ZIP: removed (Chrome keeps it in a temporary file until close). */
function abortSink(sink: ZipSink) {
	if (sink.kind === "disk") void sink.writable.abort().catch(() => {});
}
