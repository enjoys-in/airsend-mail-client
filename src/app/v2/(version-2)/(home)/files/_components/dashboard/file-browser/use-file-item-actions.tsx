import { useDeleteFile, useDownloadFile, useUpdateFile } from "@/app/v2/(version-2)/(home)/files/_hooks/useFileOperations";
import { usePinFile, usePinnedFiles, useUnpinFile } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveOps";
import { useDownloadContext } from "@/app/v2/(version-2)/(home)/files/_components/providers/download-provider";
import { useAccountProvider } from "@/app/v2/(version-2)/(home)/files/_components/providers/account-provider";
import { RenameFileDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/rename-file-dialog";
import { DeleteFileDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/delete-file-dialog";
import { ShareFileDialog } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/share-file-dialog";
import { FileDetailsPanel } from "@/app/v2/(version-2)/(home)/files/_components/dialogs/file-details-panel";
import type { File } from "@/app/v2/(version-2)/(home)/files/_packages/shared";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { folderSearch } from "@/app/v2/(version-2)/(home)/files/_lib/views";
import { useTrashActions, useTrashSupported } from "@/app/v2/(version-2)/(home)/files/_hooks/useDriveViews";

// Every action on one file or folder, shared by the "⋮" dropdown (file-actions.tsx) and the right-click menu
// (file-context-menu.tsx). Render `dialogs` once next to whichever menu uses it.

type DialogName = "delete" | "rename" | "share" | "details";

export const isFolderFile = (file: File) => file.type === "folder" || file.mimeType?.includes("folder");

export function useFileItemActions(file: File) {
	const isFolder = isFolderFile(file);
	const navigate = useNavigate({ from: "/dashboard/$providerSlug/$accountId" });
	const search = useSearch({ from: "/_protected/dashboard/$providerSlug/$accountId" });
	const { providerId, accountId } = useAccountProvider();
	const { mutateAsync: deleteFile } = useDeleteFile();
	const { mutate: renameFile } = useUpdateFile();
	const { mutate: downloadFile } = useDownloadFile();
	const { mutate: pinFile } = usePinFile();
	const { mutate: unpinFile } = useUnpinFile();
	const { data: pins } = usePinnedFiles();
	const downloads = useDownloadContext();
	const trashOn = useTrashSupported();
	const { restore } = useTrashActions();
	const [dialog, setDialog] = useState<DialogName | null>(null);

	const pin = pins?.find(p => p.fileId === file.id && p.accountId === accountId);

	const download = () => {
		if (isFolder) return void toast.error("Folders can't be downloaded");
		if (file.webContentLink) return void window.open(file.webContentLink, "_blank");
		downloads.startDownload?.(file.id, file.name);
		downloadFile(
			{
				fileId: file.id,
				fileName: file.name,
				version: file.modifiedTime ? `${file.modifiedTime}:${file.size ?? ""}` : undefined,
				onProgress: p => downloads.updateProgress?.(file.id, p),
			},
			{
				onSuccess: () => downloads.completeDownload?.(file.id),
				onError: e => downloads.errorDownload?.(file.id, e instanceof Error ? e.message : "Download failed"),
			}
		);
	};

	/** A folder opens (leaving a view such as Recent or a search); a file opens in the viewer (?id=). */
	const open = () => {
		if (isFolder) return void navigate({ search: { ...folderSearch(file.id), type: search.type } });
		void navigate({ search: { ...search, id: file.id } });
	};

	const togglePin = () => {
		if (pin) return unpinFile(pin.id, { onSuccess: () => toast.success("Removed from Starred") });
		if (!providerId) return;
		pinFile(
			{ fileId: file.id, name: file.name, type: isFolder ? "folder" : "file", mimeType: file.mimeType, provider: providerId },
			{ onSuccess: () => toast.success("Added to Starred"), onError: e => toast.error(e.message) }
		);
	};

	/** The provider's own link when it has one, else a link to this item inside the app. */
	const copyLink = () => {
		const url = new URL(window.location.href);
		// The link opens the item's own folder (a view such as Recent is not part of it).
		for (const key of ["view", "q", "stype", "mod"]) url.searchParams.delete(key);
		url.searchParams.set("folderId", isFolder ? file.id : ((search.view ? file.parentId : search.folderId) || "root"));
		if (!isFolder) url.searchParams.set("id", file.id);
		navigator.clipboard.writeText(file.webViewLink || url.toString()).then(
			() => toast.success("Link copied"),
			() => toast.error("Could not copy the link")
		);
	};

	const close = () => setDialog(null);
	const kind = isFolder ? "folder" : "file";
	const dialogs = (
		<>
			<DeleteFileDialog
				isOpen={dialog === "delete"}
				onClose={close}
				onDelete={async () => {
					// Telegram may keep the file's messages (no "Delete messages" right, older than 48 h): say so.
					const result = await deleteFile({ fileId: file.id });
					return { warning: result?.leftBehind?.message, trashedId: result?.trashed?.id };
				}}
				trash={trashOn}
				onUndo={trashedId => restore.mutate({ id: trashedId, name: file.name })}
				fileName={file.name}
				fileType={kind}
			/>
			<RenameFileDialog
				isOpen={dialog === "rename"}
				onClose={close}
				onRename={async name => renameFile({ fileId: file.id, name })}
				currentName={file.name}
				fileType={kind}
			/>
			{dialog === "share" && <ShareFileDialog isOpen onClose={close} fileId={file.id} fileName={file.name} isFolder={isFolder} />}
			<FileDetailsPanel isOpen={dialog === "details"} onClose={close} file={file} isFolder={isFolder} />
		</>
	);

	return {
		isFolder,
		isPinned: !!pin,
		/** Delete moves to the trash here. */
		trash: trashOn,
		open,
		download,
		togglePin,
		copyLink,
		share: () => setDialog("share"),
		details: () => setDialog("details"),
		rename: () => setDialog("rename"),
		remove: () => setDialog("delete"),
		dialogs,
	};
}

export type FileItemActions = ReturnType<typeof useFileItemActions> & {
	/** Toggles the item in the list's selection (where the list has one). */
	select?: () => void;
	selected?: boolean;
	/** A folder: Download as ZIP (where the list offers it). */
	downloadZip?: () => void;
};
