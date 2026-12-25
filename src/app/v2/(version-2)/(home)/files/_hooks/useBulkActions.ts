import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { useDeleteFile } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { filesApi } from "@/app/v2/(version-2)/(home)/files/_lib/drive-walk";
import { handleUnauthorizedError } from "@/app/v2/(version-2)/(home)/files/_utils/client";
import type { File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";

// Delete and move for a selection: the per-item endpoints, one item at a time (the service rate-limits each), with
// progress. Delete goes through useDeleteFile (the item leaves every loaded list and its stored copy at once, the local
// copy of the file goes too). Move is the move endpoint; the lists change like a drag-and-drop move, with one toast for
// all instead of one per item.

export interface BulkResult {
	done: number;
	failed: number;
	/** Telegram kept some messages (no "Delete messages" right, older than 48 h). */
	warnings: string[];
}

export function useBulkActions() {
	const queryClient = useQueryClient();
	const { clientPromise, providerId, accountId } = useAccountProvider();
	const { mutateAsync: deleteFile } = useDeleteFile();

	const bulkDelete = useCallback(
		async (files: File[], onProgress?: (done: number) => void): Promise<BulkResult> => {
			const result: BulkResult = { done: 0, failed: 0, warnings: [] };
			for (const [i, file] of files.entries()) {
				try {
					const answer = await deleteFile({ fileId: file.id });
					if (answer?.leftBehind?.message) result.warnings.push(answer.leftBehind.message);
					result.done++;
				} catch {
					result.failed++; // useDeleteFile said why and put the item back
				}
				onProgress?.(i + 1);
			}
			return result;
		},
		[deleteFile]
	);

	const bulkMove = useCallback(
		async (files: File[], fromParentId: string, targetParentId: string, onProgress?: (done: number) => void): Promise<BulkResult> => {
			const api = await filesApi(clientPromise);
			const result: BulkResult = { done: 0, failed: 0, warnings: [] };
			const listKey = ["files", providerId, accountId, fromParentId];
			const moved = new Set<string>();
			for (const [i, file] of files.entries()) {
				try {
					await handleUnauthorizedError(
						() => api.move.$post({ json: { sourceId: file.id, targetParentId } }),
						"Failed to move file"
					);
					moved.add(file.id);
					// The moved item leaves this folder's list (and its stored copy) at once.
					queryClient.setQueryData<File[]>(listKey, old => old?.filter(f => f.id !== file.id));
					result.done++;
				} catch (error) {
					console.error(`[files] could not move ${file.name}:`, error);
					result.failed++;
				}
				onProgress?.(i + 1);
			}
			// The target gains the items; this folder is checked again too (an id may change with its folder on S3).
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: ["files", providerId, accountId, targetParentId] }),
				moved.size > 0 ? queryClient.invalidateQueries({ queryKey: listKey }) : undefined,
			]);
			return result;
		},
		[clientPromise, providerId, accountId, queryClient]
	);

	return { bulkDelete, bulkMove };
}
