import { FilesDialog, FilesDialogBody, FilesDialogContent, FilesDialogFooter, FilesDialogHeader } from "./files-dialog";
import { UploadZone } from "@/app/v2/(version-2)/(home)/files/_components/upload/upload-zone";
import { useState, type FormEvent } from "react";
import type { UploadFileDialogProps } from "@/app/v2/(version-2)/(home)/files/_lib/types";
import { useTreeUpload } from "@/app/v2/(version-2)/(home)/files/_hooks/useTreeUpload";
import { browserRelativePath, planTree } from "@/app/v2/(version-2)/(home)/files/_lib/zip/extract-plan";
import { Button } from "@/components/ui/button";
import { FolderUp } from "lucide-react";

/** The picked folder's files, with their folder paths, as a tree upload plan. */
export function planBrowserFiles(files: File[]) {
	return planTree(files.map(file => ({ path: browserRelativePath(file), dir: false, size: file.size, ref: file })));
}

/**
 * Upload a folder: its folders are created in the open folder (one of the same name is reused) and its files join the
 * upload queue, each into its own folder. Progress, pause / cancel and retries are in the upload panel.
 */
export function UploadFolderDialog({ open, onOpenChange, parentId }: UploadFileDialogProps) {
	const [selectedFolder, setSelectedFolder] = useState<File[] | null>(null);
	const uploadTree = useTreeUpload();

	const setOpen = (isOpen: boolean) => {
		if (!isOpen) setSelectedFolder(null);
		onOpenChange(isOpen);
	};

	const handleUploadFolder = (event: FormEvent) => {
		event.preventDefault();
		if (!selectedFolder || selectedFolder.length === 0) return;
		const plan = planBrowserFiles(selectedFolder);
		const label = plan.folders[0]?.[0] ?? "Folder";
		setOpen(false);
		void uploadTree({ plan, parentId, label, fileOf: file => file }).catch(() => {
			// toasted by useTreeUpload
		});
	};

	return (
		<FilesDialog open={open} onOpenChange={setOpen}>
			<FilesDialogContent size="md">
				<FilesDialogHeader icon={<FolderUp />} title="Upload Folder" description="Click or drag and drop a folder below to upload." />
				<form className="flex min-h-0 flex-1 flex-col" onSubmit={handleUploadFolder}>
					<FilesDialogBody className="py-0">
						<UploadZone onFilesSelected={files => setSelectedFolder(Array.from(files))} isFolder={true} />
					</FilesDialogBody>
					<FilesDialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setOpen(false)}
							className="cursor-pointer"
						>
							Cancel
						</Button>
						<Button type="submit" disabled={!selectedFolder || selectedFolder.length === 0} className="cursor-pointer">
							Upload {selectedFolder && selectedFolder.length > 0 ? `(${selectedFolder.length} files)` : ""}
						</Button>
					</FilesDialogFooter>
				</form>
			</FilesDialogContent>
		</FilesDialog>
	);
}
