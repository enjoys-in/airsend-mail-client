import type {
	CreateFileSchema,
	DeleteFileSchema,
	File,
	GetFileByIdSchema,
	GetFilesSchema,
	MoveFileSchema,
	UpdateFileSchema,
	UploadFileSchema,
} from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import type { DriveProviderClient } from "@/app/v2/(version-2)/(home)/files/_utils/client";
import { handleUnauthorizedError } from "@/app/v2/(version-2)/(home)/files/_utils/client";
import { toast } from "sonner";
import { usePersistedQuery } from "@/app/v2/(version-2)/(home)/files/_lib/files-list-cache";
import { filesCacheScope } from "@/app/v2/(version-2)/(home)/files/_lib/session";
import { dropCachedBlob, getCachedBlob, putCachedBlob } from "@/lib/blob-cache";
import { ServiceUnavailableError } from "@/app/v2/(version-2)/(home)/files/_lib/service-unavailable";
import { forgetUploadKey, keyForUpload, uploadFingerprint } from "@/lib/upload/idempotent-upload";
import { uploadManager, UploadCancelled } from "@/lib/upload/queue";
import { useEffect } from "react";
import { openDirectDownload, readDirectAnswer } from "@/lib/upload/direct-download";

/**
 * DELETE /api/files answers 200 with `leftBehind` when the file is gone from Files but Telegram refused to delete its
 * messages (the bot lacks "Delete messages", or they are older than 48 h): `leftBehind.message` says so.
 */
export interface DeleteFileResult {
	success?: boolean;
	message?: string;
	leftBehind?: { message?: string; chatId?: string | number; messageIds?: number[]; reason?: string };
	/** A newer service moves the item to the trash: its trash entry (restore it with `trashed.id`). */
	trashed?: { id: string; name?: string; purgeAt?: string };
}

/** The service refused the delete with its own message (e.g. 502 "Telegram can't be reached, try again"). */
class DeleteFileError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "DeleteFileError";
	}
}

const GATEWAY_STATUSES = new Set([502, 503, 504]);

/** Plain fetch for the delete (statuses as they are); a request that never reached the service is still "unavailable". */
const deleteFetch = (input: RequestInfo | URL, init?: RequestInit) =>
	fetch(input, init).catch(error => {
		if (error instanceof DOMException && error.name === "AbortError") throw error;
		throw new ServiceUnavailableError();
	});


/** A folder of up to 100 pages (10,000 items at 100 a page) is listed whole. */
const MAX_LIST_PAGES = 100;

/**
 * A folder's files: the last known list from IndexedDB shows at once and the fresh one replaces it. Fetched only when
 * the folder opens and on Refresh (uploads, renames, deletes and moves refetch it too).
 */
export function useGetFiles({
	parentId,
	pageSize,
	pageToken,
	returnedValues,
	enabled = true,
}: GetFilesSchema & { enabled?: boolean }) {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	const queryKey = ["files", providerId, accountId, parentId];
	usePersistedQuery(queryKey, { ns: "files:list", parts: [providerId, accountId, parentId] }, enabled && !!providerId && !!accountId);

	return useQuery({
		queryKey,
		queryFn: async () => {
			const BASE_FILE_CLIENT = await getBaseFileClient(clientPromise);
			// A newer service names the next page in X-Next-Page-Token: the whole folder is loaded (up to MAX_LIST_PAGES
			// pages). An older one sends no header: its one page, as before.
			const files: File[] = [];
			const seen = new Set<string>();
			let token = pageToken;
			for (let page = 0; page < MAX_LIST_PAGES; page++) {
				const response = await handleUnauthorizedError(
					() =>
						BASE_FILE_CLIENT.$get({
							query: { parentId, pageSize: pageSize.toString(), pageToken: token, returnedValues },
						}),
					"Failed to fetch files"
				);
				const items = (await response.json()) as File[];
				if (Array.isArray(items)) files.push(...items);
				const next = response.headers.get("X-Next-Page-Token");
				if (!next || seen.has(next)) break;
				seen.add(next);
				token = next;
			}
			return files;
		},
		enabled: enabled && !!providerId && !!accountId,
		retry: 2,
		// Fetched when a folder opens (going back to one within 30 s reuses it) and on Refresh; no polling.
		staleTime: 30_000,
		refetchOnReconnect: false,
	});
}

// DO NOT REMOVE: this will be needed for future features
export function useGetFile({ fileId, returnedValues }: GetFileByIdSchema) {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	return useQuery({
		queryKey: ["file", providerId, accountId, fileId],
		queryFn: async () => {
			const BASE_FILE_CLIENT = await getBaseFileClient(clientPromise);
			const response = await handleUnauthorizedError(
				() =>
					BASE_FILE_CLIENT[":fileId"].$get({
						param: { fileId: fileId },
						query: { returnedValues },
					}),
				"Failed to fetch file"
			);
			return await response.json();
		},
		enabled: !!providerId && !!accountId,
		retry: 2,
	});
}

export function useDeleteFile() {
	const queryClient = useQueryClient();
	const { clientPromise, providerId, accountId } = useAccountProvider();
	return useMutation({
		mutationFn: async ({ fileId }: DeleteFileSchema): Promise<DeleteFileResult> => {
			const BASE_FILE_CLIENT = await getBaseFileClient(clientPromise);
			// Its own fetch: the service's 502 "Telegram can't be reached, try again" must reach the user (the shared one
			// turns every 502 into "service not available").
			const res: Response = await BASE_FILE_CLIENT.$delete({ query: { fileId } }, { fetch: deleteFetch });
			if (GATEWAY_STATUSES.has(res.status)) {
				const body = (await res.json().catch(() => null)) as { message?: string } | null;
				// Nothing was deleted: the rollback keeps the item.
				throw body?.message ? new DeleteFileError(body.message) : new ServiceUnavailableError();
			}
			const response = await handleUnauthorizedError(() => Promise.resolve(res), "Failed to delete file");
			void dropCachedBlob(filesBlobScope(providerId, accountId), fileId); // the local copy of a deleted file goes too
			return (await response.json().catch(() => ({}))) as DeleteFileResult;
		},
		// Optimistic: the file leaves every loaded folder list of this storage account (and their stored copies) at once.
		onMutate: async deletedFile => {
			const lists = { queryKey: ["files", providerId, accountId] };
			await queryClient.cancelQueries(lists);

			const previousFiles = queryClient.getQueriesData<File[]>(lists);

			queryClient.setQueriesData<File[]>(lists, old => old?.filter(file => file.id !== deletedFile.fileId));

			return { previousFiles };
		},
		// Handles rollback on error
		onError: (error, __, context) => {
			context?.previousFiles.forEach(([key, files]) => queryClient.setQueryData(key, files));
			toast.error(error instanceof DeleteFileError ? error.message : "Failed to delete file");
		},
		onSettled: async () => {
			await queryClient.invalidateQueries({ queryKey: ["files"] });
		},
	});
}

export function useUpdateFile() {
	const queryClient = useQueryClient();
	const { clientPromise, providerId, accountId } = useAccountProvider();
	return useMutation({
		mutationFn: async ({ fileId, name }: UpdateFileSchema) => {
			const BASE_FILE_CLIENT = await getBaseFileClient(clientPromise);
			const response = await handleUnauthorizedError(
				() =>
					BASE_FILE_CLIENT.$put({
						query: { fileId, name },
					}),
				"Failed to update file"
			);
			return await response.json();
		},
		// Optimistic: the new name shows in every loaded folder list of this storage account (and their stored copies).
		onMutate: async ({ fileId, ...dataToUpdate }) => {
			const lists = { queryKey: ["files", providerId, accountId] };
			await queryClient.cancelQueries(lists);

			const previousFiles = queryClient.getQueriesData<File[]>(lists);

			queryClient.setQueriesData<File[]>(lists, old =>
				old?.map(file => (file.id === fileId ? { ...file, ...dataToUpdate } : file))
			);

			return { previousFiles };
		},
		// Handles rollback on error
		onError: (_, __, context) => {
			context?.previousFiles.forEach(([key, files]) => queryClient.setQueryData(key, files));
			toast.error("Failed to update file");
		},
		onSettled: async () => {
			await queryClient.invalidateQueries({ queryKey: ["files"] });
		},
	});
}

export function useCreateFolder() {
	const queryClient = useQueryClient();
	const { clientPromise } = useAccountProvider();
	return useMutation({
		mutationFn: async ({ name, mimeType, parent }: CreateFileSchema) => {
			const BASE_FILE_CLIENT = await getBaseFileClient(clientPromise);
			const response = await handleUnauthorizedError(
				() =>
					BASE_FILE_CLIENT.$post({
						query: {
							name,
							mimeType,
							parent,
						},
					}),
				"Failed to create folder"
			);
			return await response.json();
		},
		onSuccess: async () => {
			toast.success("Folder created successfully");
			await queryClient.invalidateQueries({ queryKey: ["files"] });
		},
		onError: error => {
			console.error("Error creating folder:", error);
			const errorMessage = error.message || "Failed to create folder";
			toast.error(errorMessage);
		},
	});
}

export const uploadMutationKey = ["uploadFile"];

/**
 * Uploads a file into a folder through the app's upload queue (lib/upload/queue): resumable chunks (straight to S3 or
 * Google Drive where the storage allows it, through the service for Telegram), retries and resume, the floating upload
 * panel, a copy on this device so it can continue after a reload, and the single-request upload on an older service.
 * The upload keeps going when the user leaves Files.
 */
export function useUploadFile() {
	const queryClient = useQueryClient();
	const { providerId, accountId } = useAccountProvider();
	return useMutation({
		mutationKey: uploadMutationKey,
		mutationFn: async ({ file, parentId }: UploadFileSchema) => {
			if (!providerId || !accountId) throw new Error("No storage account is open");
			// One Idempotency-Key per upload, reused when the same file goes to the same folder again after a failure: the
			// service answers the session already open, so nothing is stored twice.
			const fingerprint = uploadFingerprint(file, `files:${providerId}:${accountId}:${parentId ?? "root"}`);
			const { done } = uploadManager.enqueue({
				file,
				target: { kind: "drive", providerId, accountId, parentId: parentId ?? "root" },
				source: "files",
				idempotencyKey: keyForUpload(fingerprint),
				persist: true,
			});
			try {
				const result = await done;
				forgetUploadKey(fingerprint);
				return result;
			} catch (err) {
				if (err instanceof UploadCancelled) forgetUploadKey(fingerprint);
				throw err;
			}
		},
		onSuccess: async () => {
			// Invalidate the files query to refetch the updated list
			await queryClient.invalidateQueries({ queryKey: ["files"] });
		},
		onError: error => {
			if (error instanceof UploadCancelled) return;
			console.error("Error uploading file:", error);
			toast.error(error.message || "Failed to upload file");
		},
	});
}

/**
 * Folder lists refresh when an upload into them finishes, also one that continued after a reload or was retried from
 * the upload panel (no Files page was waiting for it). Mounted once in the Files app.
 */
export function useUploadsRefreshFiles() {
	const queryClient = useQueryClient();
	useEffect(
		() =>
			uploadManager.onCompleted(e => {
				if (e.target.kind !== "drive") return;
				void queryClient.invalidateQueries({ queryKey: ["files", e.target.providerId, e.target.accountId] });
			}),
		[queryClient]
	);
}

// DO NOT REMOVE: this will be needed for future features
export function useUploadFolder() {}

/**
 * Where local copies of Files downloads live (lib/blob-cache): the account and organization the files backend confirmed
 * (session.ts) plus the storage account, since file ids are only unique within one. Empty (no cache) until all are known.
 */
export function filesBlobScope(providerId: string | null | undefined, accountId: string | null | undefined): string {
	const scope = filesCacheScope();
	if (!scope || !providerId || !accountId) return "";
	return `files:${scope.email.toLowerCase()}:${scope.orgId}:${providerId}:${accountId}`;
}

export function saveBlobAs(blob: Blob, filename: string) {
	const url = window.URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	window.URL.revokeObjectURL(url);
	document.body.removeChild(a);
}

export function useDownloadFile() {
	const { clientPromise, providerId, accountId } = useAccountProvider();
	return useMutation({
		mutationFn: async ({
			fileId,
			exportMimeType,
			fileName,
			version,
			onProgress,
		}: {
			fileId: string;
			exportMimeType?: string;
			fileName?: string;
			/** The file's modifiedTime (or etag): a local copy of another version is not used. */
			version?: string;
			onProgress?: (progress: number) => void;
		}) => {
			// Opened before on this device: the local copy, at once (an export is its own copy).
			const blobScope = filesBlobScope(providerId, accountId);
			const cacheId = exportMimeType ? `${fileId}@${exportMimeType}` : fileId;
			const local = blobScope ? await getCachedBlob(blobScope, cacheId, version) : null;
			if (local) {
				const filename = fileName || local.name || "download";
				saveBlobAs(local.blob, filename);
				onProgress?.(100);
				return { success: true, filename };
			}
			const keep = (blob: Blob, filename: string) => {
				if (blobScope) void putCachedBlob(blobScope, cacheId, blob, { name: filename, version });
			};

			const BASE_FILE_CLIENT = await getBaseFileClient(clientPromise);
			const request = (asUrl: boolean) =>
				handleUnauthorizedError(
					() =>
						BASE_FILE_CLIENT.download.$get({
							query: { fileId, exportMimeType, ...(asUrl ? { as: "url" } : {}) },
						}),
					"Failed to download file"
				);
			// S3: a short-lived link straight to the bucket, opened as a plain browser download (never stored). Telegram and
			// Google Drive: the service streams the file, read below with progress. An older service sends the file at once.
			const answer = await readDirectAnswer(await request(!exportMimeType));
			if (answer.kind === "direct") {
				openDirectDownload(answer.url);
				onProgress?.(100);
				return { success: true, filename: fileName || answer.name || "download" };
			}
			const response: Response = answer.kind === "bytes" ? answer.response : await request(false);

			if (!response.ok) {
				const errorData = (await response.json().catch(() => ({}))) as { message?: string };
				const errorMessage = errorData?.message || "Failed to download file";
				throw new Error(errorMessage);
			}

			// Get the filename from the Content-Disposition header
			const contentDisposition = response.headers.get("Content-Disposition");
			let filename = fileName || "download";
			if (contentDisposition) {
				const filenameMatch = contentDisposition.match(/filename="(.+)"/);
				if (filenameMatch && filenameMatch[1]) {
					filename = filenameMatch[1];
				}
			}

			// Track download progress if the response supports it
			const contentLength = response.headers.get("Content-Length");
			const total = contentLength ? Number.parseInt(contentLength, 10) : 0;
			let loaded = 0;

			if (response.body && total > 0) {
				const reader = response.body.getReader();
				const chunks: BlobPart[] = [];

				while (true) {
					const { done, value } = await reader.read();
					if (done) break;

					chunks.push(value);
					loaded += value.length;

					// Update progress
					if (onProgress && total > 0) {
						const progress = Math.round((loaded / total) * 100);
						onProgress(progress);
					}
				}

				// Combine chunks into blob
				const blob = new Blob(chunks, { type: response.headers.get("Content-Type") ?? undefined });
				saveBlobAs(blob, filename);
				keep(blob, filename);
			} else {
				// Fallback for responses without progress tracking
				const blob = await response.blob();
				saveBlobAs(blob, filename);
				keep(blob, filename);
			}

			return { success: true, filename };
		},
		onSuccess: data => {
			toast.success(`${data.filename} downloaded successfully`);
		},
		onError: error => {
			console.error("Download error:", error);
			toast.error(error instanceof Error ? error.message : "Failed to download file");
		},
	});
}

export function useMoveFile() {
	const queryClient = useQueryClient();
	const { clientPromise, providerId, accountId } = useAccountProvider();
	return useMutation({
		mutationFn: async ({ sourceId, targetParentId, newName }: MoveFileSchema & { parentId: string }) => {
			const BASE_FILE_CLIENT = await getBaseFileClient(clientPromise);
			const response = await handleUnauthorizedError(
				() =>
					BASE_FILE_CLIENT.move.$post({
						json: {
							sourceId,
							targetParentId,
							newName,
						},
					}),
				"Failed to move file"
			);
			return await response.json();
		},
		onMutate: async ({ sourceId, parentId }) => {
			await queryClient.cancelQueries({ queryKey: ["files", providerId, accountId, parentId] });

			const previousFiles = queryClient.getQueryData<File[]>(["files", providerId, accountId, parentId]);

			queryClient.setQueryData(["files", providerId, accountId, parentId], (old: File[] = []) =>
				old.filter(file => file.id !== sourceId)
			);

			return { previousFiles };
		},
		onSuccess: async (_, { targetParentId }) => {
			toast.success("File moved successfully");
			// The target folder gains the file: its list (and stored copy) is fetched again when it is shown.
			await queryClient.invalidateQueries({ queryKey: ["files", providerId, accountId, targetParentId] });
		},
		onError: async (error, { parentId }, context) => {
			queryClient.setQueryData(["files", providerId, accountId, parentId], context?.previousFiles);
			console.error("Error moving file:", error);
			toast.error(error.message ?? "Failed to move file");
		},
	});
}

async function getBaseFileClient(clientPromise: Promise<DriveProviderClient>) {
	const client = await clientPromise;
	const BASE_FILE_CLIENT = client.api.files;
	return BASE_FILE_CLIENT;
}
