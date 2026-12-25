import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { useUploadFile } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { createFolderGetId, filesApi, isFolderItem, listAllChildren } from "@/app/v2/(version-2)/(home)/files/_lib/drive-walk";
import type { TreePlan } from "@/app/v2/(version-2)/(home)/files/_lib/zip/extract-plan";

/**
 * Uploads a planned tree (a picked or dropped folder, an extracted ZIP) into a folder: its folders are created one by
 * one, parents first, through the create-folder endpoint (a folder of the same name already there is reused, so an
 * upload can be repeated into the same place), then every file joins the app's upload queue (useUploadFile: resumable,
 * the upload panel, retries). `fileOf` turns a planned file into the bytes to upload, one at a time (an extracted ZIP
 * entry is inflated only when its turn comes).
 */
export function useTreeUpload() {
	const queryClient = useQueryClient();
	const { clientPromise, providerId, accountId } = useAccountProvider();
	const { mutate: uploadFile } = useUploadFile();

	return useCallback(
		async <T>({
			plan,
			parentId,
			fileOf,
			label,
			signal,
		}: {
			plan: TreePlan<T>;
			parentId: string;
			fileOf: (ref: T, name: string) => Promise<File> | File;
			/** For the progress toast: "photos" or "archive.zip". */
			label: string;
			signal?: AbortSignal;
		}): Promise<{ queued: number; failed: number }> => {
			const api = await filesApi(clientPromise);
			const toastId = toast.loading(`Preparing "${label}"…`);
			// path ("a/b") → folder id; "" is the target.
			const ids = new Map<string, string>([["", parentId]]);
			// Children of folders that existed before (where a same-named folder may already be); new folders are empty.
			const existing = new Map<string, Map<string, string>>();
			const childrenOf = async (folderId: string) => {
				let names = existing.get(folderId);
				if (!names) {
					names = new Map();
					for (const child of await listAllChildren(api, folderId, signal)) {
						if (isFolderItem(child) && !names.has(child.name)) names.set(child.name, child.id);
					}
					existing.set(folderId, names);
				}
				return names;
			};
			const created = new Set<string>();
			const failedFolders = new Set<string>();
			let failed = 0;

			try {
				for (const [i, folder] of plan.folders.entries()) {
					signal?.throwIfAborted();
					const key = folder.join("/");
					const parentKey = folder.slice(0, -1).join("/");
					const parent = ids.get(parentKey);
					if (!parent) {
						failedFolders.add(key);
						continue;
					}
					const name = folder[folder.length - 1];
					toast.loading(`Creating folders ${i + 1} of ${plan.folders.length}…`, { id: toastId });
					try {
						const reuse = created.has(parent) ? undefined : (await childrenOf(parent)).get(name);
						const id = reuse ?? (await createFolderGetId(api, name, parent, signal));
						if (!reuse) created.add(id);
						ids.set(key, id);
					} catch (error) {
						if (signal?.aborted) throw error;
						console.error(`[files] could not create folder ${key}:`, error);
						failedFolders.add(key);
					}
				}

				let queued = 0;
				for (const [i, planned] of plan.files.entries()) {
					signal?.throwIfAborted();
					const folderId = ids.get(planned.dirs.join("/"));
					if (!folderId) {
						failed++;
						continue;
					}
					if (plan.files.length > 20 && i % 10 === 0) {
						toast.loading(`Adding files to the upload queue: ${i + 1} of ${plan.files.length}…`, { id: toastId });
					}
					try {
						uploadFile({ file: await fileOf(planned.ref, planned.name), parentId: folderId });
						queued++;
					} catch (error) {
						if (signal?.aborted) throw error;
						console.error(`[files] could not read ${planned.name}:`, error);
						failed++;
					}
				}

				const what = queued === 1 ? "1 file" : `${queued} files`;
				const problems = failed + failedFolders.size;
				if (problems > 0) {
					toast.warning(`Uploading ${what} from "${label}". ${problems} could not be added (see the console).`, { id: toastId });
				} else if (queued === 0) {
					toast.success(`"${label}" created`, { id: toastId });
				} else {
					toast.success(`Uploading ${what} from "${label}"`, { id: toastId });
				}
				return { queued, failed: problems };
			} catch (error) {
				if (signal?.aborted) toast.info(`"${label}" cancelled`, { id: toastId });
				else toast.error(error instanceof Error ? error.message : `Could not upload "${label}"`, { id: toastId });
				throw error;
			} finally {
				// New folders show in their parents' lists (and their stored copies).
				if (created.size > 0) void queryClient.invalidateQueries({ queryKey: ["files", providerId, accountId] });
			}
		},
		[clientPromise, providerId, accountId, uploadFile, queryClient]
	);
}
