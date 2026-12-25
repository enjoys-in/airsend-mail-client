import { FilesDialog, FilesDialogBody, FilesDialogContent, FilesDialogFooter, FilesDialogHeader } from "./files-dialog";
import { UploadZone } from "@/app/v2/(version-2)/(home)/files/_components/upload/upload-zone";
import { useEffect, useState, type FormEvent } from "react";
import type { UploadFileDialogProps } from "@/app/v2/(version-2)/(home)/files/_lib/types";
import { Button } from "@/components/ui/button";
import { FolderUp } from "lucide-react";
import { toast } from "sonner";

export function UploadFolderDialog({ open, onOpenChange }: UploadFileDialogProps) {
	const [selectedFolder, setSelectedFolder] = useState<FileList | null>(null);
	const [isUploading, setIsUploading] = useState(false);
	const [uploadProgress, setUploadProgress] = useState(0);

	// Reset states when dialog closes
	useEffect(() => {
		if (!open) {
			setSelectedFolder(null);
			setIsUploading(false);
			setUploadProgress(0);
		}
	}, [open]);

	const simulateUploadProgress = () => {
		setIsUploading(true);
		let progress = 0;
		const interval = setInterval(() => {
			progress += 5;
			setUploadProgress(progress);
			if (progress >= 100) {
				clearInterval(interval);
				setTimeout(() => {
					if (selectedFolder) {
						// Get the folder name from the first file's path
						const folderName = selectedFolder[0]?.webkitRelativePath?.split("/")[0] || "Folder";
						toast.success(
							`Successfully uploaded folder "${folderName}" with ${selectedFolder.length} ${selectedFolder.length === 1 ? "file" : "files"}`
						);
					}
					onOpenChange(false);
					setIsUploading(false);
					setUploadProgress(0);
				}, 500);
			}
		}, 100);
	};

	// TODO: Implement upload folder handler using the mutation hooks in "useFileOperations"

	const handleUploadFolder = (event: FormEvent) => {
		event.preventDefault();
		if (selectedFolder && selectedFolder.length > 0) {
			simulateUploadProgress();
		}
	};

	return (
		<FilesDialog open={open} onOpenChange={onOpenChange}>
			<FilesDialogContent size="md">
				<FilesDialogHeader icon={<FolderUp />} title="Upload Folder" description="Click or drag and drop a folder below to upload." />
				<form className="flex min-h-0 flex-1 flex-col" onSubmit={handleUploadFolder}>
					<FilesDialogBody className="py-0">
						<UploadZone
							onFilesSelected={files => setSelectedFolder(files as FileList)}
							isFolder={true}
							isUploading={isUploading}
							uploadProgress={uploadProgress}
						/>
					</FilesDialogBody>
					<FilesDialogFooter className={isUploading ? "hidden" : undefined}>
						{!isUploading && (
							<>
								<Button
									type="button"
									variant="outline"
									onClick={() => {
										onOpenChange(false);
										setSelectedFolder(null);
									}}
									className="cursor-pointer"
								>
									Cancel
								</Button>
								<Button
									type="submit"
									disabled={!selectedFolder || selectedFolder.length === 0}
									className="cursor-pointer"
								>
									Upload {selectedFolder && selectedFolder.length > 0 ? `(${selectedFolder.length} files)` : ""}
								</Button>
							</>
						)}
					</FilesDialogFooter>
				</form>
			</FilesDialogContent>
		</FilesDialog>
	);
}
